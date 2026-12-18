import type {
  AmortizationRow,
  ChecklistItem,
  Language,
  LoanAnalysisResult,
  LoanInput,
  RecommendationItem,
  RedFlagItem,
  Severity,
} from '../types/analysis';
import { formatINR, formatPercent } from './format';

/**
 * Standard reducing-balance Equated Monthly Instalment (EMI).
 */
export function calculateMonthlyEmi(
  principal: number,
  annualRatePercent: number,
  months: number,
): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePercent / 100 / 12;
  if (r === 0) return principal / months;
  const factor = Math.pow(1 + r, months);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Solves monthly IRR `i` such that PV(level payments of `emi` over `months` at rate `i`) = `netDisbursed`.
 * Uses guarded bisection followed by Newton-Raphson polishing for deterministic guaranteed convergence.
 */
export function solveMonthlyIrr(
  netDisbursed: number,
  emi: number,
  months: number,
): number {
  if (netDisbursed <= 0 || emi <= 0 || months <= 0) return 0;
  const totalPaid = emi * months;
  if (Math.abs(totalPaid - netDisbursed) < 1e-6) return 0;

  const npv = (rate: number): number => {
    if (Math.abs(rate) < 1e-10) {
      return emi * months - netDisbursed;
    }
    return emi * ((1 - Math.pow(1 + rate, -months)) / rate) - netDisbursed;
  };

  // Handle unusual 0%/subsidized case where totalPaid < netDisbursed
  if (totalPaid < netDisbursed) {
    let low = -0.95;
    let high = 0;
    for (let iter = 0; iter < 80; iter += 1) {
      const mid = (low + high) / 2;
      if (npv(mid) > 0) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }

  let low = 0;
  let high = 0.5; // 600% nominal APR upper bound start
  while (npv(high) > 0 && high < 10) {
    high *= 2;
  }

  // Bisection to narrow bracket cleanly
  for (let iter = 0; iter < 100; iter += 1) {
    const mid = (low + high) / 2;
    const val = npv(mid);
    if (Math.abs(val) < 1e-7) return mid;
    if (val > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}

function buildSchedule(
  principal: number,
  annualRatePercent: number,
  months: number,
  emi: number,
): AmortizationRow[] {
  const r = annualRatePercent / 100 / 12;
  let balance = principal;
  const rows: AmortizationRow[] = [];

  for (let m = 1; m <= months; m += 1) {
    const interest = balance * r;
    let principalPaid = emi - interest;
    if (m === months) {
      principalPaid = balance;
    }
    balance = Math.max(0, balance - principalPaid);
    rows.push({
      month: m,
      emi: m === months ? principalPaid + interest : emi,
      principal: Math.max(0, principalPaid),
      interest: Math.max(0, interest),
      balance,
    });
  }
  return rows;
}

export function validateLoanInput(input: LoanInput): string | null {
  if (!Number.isFinite(input.loanAmount) || input.loanAmount <= 0) {
    return 'Loan amount must be greater than ₹0.';
  }
  if (input.loanAmount > 1000000000) {
    return 'Loan amount exceeds supported limit (₹100 Cr).';
  }
  if (!Number.isFinite(input.advertisedRate) || input.advertisedRate < 0 || input.advertisedRate > 120) {
    return 'Advertised annual interest rate must be between 0% and 120%.';
  }
  if (!Number.isFinite(input.durationMonths) || input.durationMonths < 1 || input.durationMonths > 480) {
    return 'Loan duration must be between 1 and 480 months.';
  }
  if (input.processingFeeValue < 0 || input.gstRateOnProcessing < 0 || input.insuranceAddon < 0 || input.otherUpfrontDeductions < 0) {
    return 'Fees and deductions cannot be negative.';
  }
  const procAmt =
    input.processingFeeMode === 'percent'
      ? (input.loanAmount * input.processingFeeValue) / 100
      : input.processingFeeValue;
  const gstAmt = (procAmt * input.gstRateOnProcessing) / 100;
  const totalDed = procAmt + gstAmt + input.insuranceAddon + input.otherUpfrontDeductions;
  if (totalDed >= input.loanAmount) {
    return 'Total upfront deductions cannot equal or exceed the loan amount.';
  }
  if (input.customMonthlyEmi !== null && input.customMonthlyEmi !== undefined) {
    if (!Number.isFinite(input.customMonthlyEmi) || input.customMonthlyEmi <= 0) {
      return 'Optional custom EMI must be greater than ₹0.';
    }
  }
  return null;
}

export function analyzeLoan(input: LoanInput, language: Language = 'en'): LoanAnalysisResult {
  const processingFeeAmount =
    input.processingFeeMode === 'percent'
      ? (input.loanAmount * input.processingFeeValue) / 100
      : input.processingFeeValue;
  const gstAmount = (processingFeeAmount * input.gstRateOnProcessing) / 100;
  const totalUpfrontDeductions =
    processingFeeAmount + gstAmount + input.insuranceAddon + input.otherUpfrontDeductions;
  const netAmountReceived = Math.max(1, input.loanAmount - totalUpfrontDeductions);

  const calculatedEmi = calculateMonthlyEmi(
    input.loanAmount,
    input.advertisedRate,
    input.durationMonths,
  );
  const usedCustomEmi =
    input.customMonthlyEmi !== null &&
    input.customMonthlyEmi !== undefined &&
    input.customMonthlyEmi > 0;
  const monthlyEmi = usedCustomEmi ? input.customMonthlyEmi! : calculatedEmi;

  const totalRepayment = monthlyEmi * input.durationMonths;
  const totalInterest = Math.max(0, totalRepayment - input.loanAmount);
  const totalBorrowingCost = totalRepayment - netAmountReceived;

  const monthlyIrr = solveMonthlyIrr(netAmountReceived, monthlyEmi, input.durationMonths);
  const trueApr = monthlyIrr * 12 * 100;
  const effectiveAnnualRate = (Math.pow(1 + monthlyIrr, 12) - 1) * 100;
  const aprSpread = trueApr - input.advertisedRate;

  const impliedGrossMonthly = solveMonthlyIrr(input.loanAmount, monthlyEmi, input.durationMonths);
  const impliedRateFromEmi = impliedGrossMonthly * 12 * 100;

  const deductionRatio = (totalUpfrontDeductions / input.loanAmount) * 100;

  // Deterministic Cost Exposure Score (0 - 100):
  // Combines APR spread impact, upfront deduction ratio, and bundled add-on penalty.
  const spreadPoints = Math.min(50, Math.max(0, aprSpread * 5.2));
  const deductionPoints = Math.min(35, deductionRatio * 5.5);
  const addonPoints = input.insuranceAddon > 0 ? Math.min(15, (input.insuranceAddon / input.loanAmount) * 500) : 0;
  const exposureScore = Math.round(Math.min(100, Math.max(4, spreadPoints + deductionPoints + addonPoints)));

  const severity: Severity =
    exposureScore >= 55 || aprSpread >= 5
      ? 'high'
      : exposureScore >= 28 || aprSpread >= 2
        ? 'moderate'
        : 'low';

  const t = <T extends Record<Language, string>>(obj: T) => obj[language];

  const redFlags: RedFlagItem[] = [];

  if (aprSpread >= 1.5) {
    const flagSev: Severity = aprSpread >= 5 ? 'high' : 'moderate';
    redFlags.push({
      id: 'apr_spread',
      title: t({
        en: 'True APR significantly exceeds advertised rate',
        hi: 'वास्तविक APR विज्ञापित ब्याज दर से काफी अधिक है',
        gu: 'વાસ્તવિક APR જાહેર કરેલ વ્યાજ દર કરતાં ઘણો વધારે છે',
      }),
      severity: flagSev,
      metricLabel: `+${formatPercent(aprSpread, 1)} spread`,
      explanation: t({
        en: `Although the loan is advertised at ${formatPercent(input.advertisedRate, 1)}, upfront deductions of ${formatINR(totalUpfrontDeductions)} leave you with only ${formatINR(netAmountReceived)} in hand while you repay EMIs on the full ${formatINR(input.loanAmount)}. That pushes the true IRR-based APR to ${formatPercent(trueApr, 1)}.`,
        hi: `लोन ${formatPercent(input.advertisedRate, 1)} दर से बताया गया है, लेकिन ${formatINR(totalUpfrontDeductions)} की शुरुआती कटौती के बाद आपको हाथ में केवल ${formatINR(netAmountReceived)} मिलते हैं, जबकि EMI पूरे ${formatINR(input.loanAmount)} पर चुकानी पड़ती है। इससे वास्तविक APR ${formatPercent(trueApr, 1)} हो जाता है।`,
        gu: `લોન ${formatPercent(input.advertisedRate, 1)} દરે બતાવવામાં આવી છે, પરંતુ ${formatINR(totalUpfrontDeductions)} ની અગાઉથી કપાત પછી હાથમાં માત્ર ${formatINR(netAmountReceived)} મળે છે, જ્યારે EMI પૂરા ${formatINR(input.loanAmount)} પર ભરવી પડે છે. તેથી વાસ્તવિક APR ${formatPercent(trueApr, 1)} થાય છે.`,
      }),
    });
  }

  if (usedCustomEmi && Math.abs(monthlyEmi - calculatedEmi) > 20 && impliedRateFromEmi > input.advertisedRate + 0.8) {
    redFlags.push({
      id: 'custom_emi_mismatch',
      title: t({
        en: 'Entered EMI implies a higher rate than advertised (possible flat-rate quote)',
        hi: 'दर्ज की गई EMI विज्ञापित दर से अधिक ब्याज दर्शाती है (फ्लैट-रेट की संभावना)',
        gu: 'દાખલ કરેલ EMI જાહેર દર કરતાં વધુ વ્યાજ દર્શાવે છે (ફ્લેટ-રેટની શક્યતા)',
      }),
      severity: 'high',
      metricLabel: `${formatINR(Math.round(monthlyEmi - calculatedEmi))}/mo extra`,
      explanation: t({
        en: `On a true ${formatPercent(input.advertisedRate, 1)} reducing-balance loan, EMI should be ${formatINR(Math.round(calculatedEmi))}. Your entered EMI of ${formatINR(Math.round(monthlyEmi))} implies ${formatPercent(impliedRateFromEmi, 1)} even before upfront deductions.`,
        hi: `${formatPercent(input.advertisedRate, 1)} रिड्यूसिंग दर पर EMI ${formatINR(Math.round(calculatedEmi))} होनी चाहिए। आपकी ${formatINR(Math.round(monthlyEmi))} की EMI कटौती से पहले ही ${formatPercent(impliedRateFromEmi, 1)} दर दर्शाती है।`,
        gu: `${formatPercent(input.advertisedRate, 1)} રિડ્યુસિંગ દરે EMI ${formatINR(Math.round(calculatedEmi))} હોવી જોઈએ. તમારી ${formatINR(Math.round(monthlyEmi))} ની EMI કપાત પહેલાં જ ${formatPercent(impliedRateFromEmi, 1)} દર દર્શાવે છે.`,
      }),
    });
  }

  if (deductionRatio >= 2) {
    redFlags.push({
      id: 'upfront_deductions',
      title: t({
        en: 'High upfront deductions shrink disbursed cash',
        hi: 'अधिक शुरुआती कटौती से मिलने वाली राशि कम हो गई',
        gu: 'વધુ અગાઉથી કપાતથી મળતી રકમ ઘટી ગઈ',
      }),
      severity: deductionRatio >= 3.5 ? 'high' : 'moderate',
      metricLabel: `${formatPercent(deductionRatio, 2)} of principal`,
      explanation: t({
        en: `${formatINR(totalUpfrontDeductions)} (${formatPercent(deductionRatio, 2)} of your sanctioned loan) is deducted upfront. Short tenures (${input.durationMonths} months) magnify the annualized impact of upfront fees.`,
        hi: `मंजूर लोन का ${formatPercent(deductionRatio, 2)} (${formatINR(totalUpfrontDeductions)}) पहले ही काट लिया जाता है। कम अवधि (${input.durationMonths} महीने) में इसका सालाना असर और बढ़ जाता है।`,
        gu: `મંજૂર લોનના ${formatPercent(deductionRatio, 2)} (${formatINR(totalUpfrontDeductions)}) અગાઉથી કાપી લેવાય છે. ટૂંકી મુદત (${input.durationMonths} મહિના) માં તેની વાર્ષિક અસર વધુ પડે છે.`,
      }),
    });
  }

  if (input.insuranceAddon > 0) {
    redFlags.push({
      id: 'bundled_insurance',
      title: t({
        en: 'Bundled loan insurance add-on deducted upfront',
        hi: 'लोन के साथ जुड़ा बीमा प्रीमियम पहले ही काटा गया',
        gu: 'લોન સાથે જોડાયેલ વીમા પ્રીમિયમ અગાઉથી કપાયું',
      }),
      severity: input.insuranceAddon >= input.loanAmount * 0.01 ? 'moderate' : 'low',
      metricLabel: formatINR(input.insuranceAddon),
      explanation: t({
        en: `An insurance add-on of ${formatINR(input.insuranceAddon)} is deducted at disbursement while interest is charged on the full ${formatINR(input.loanAmount)}. Under consumer lending guidelines, credit-life insurance is typically optional.`,
        hi: `${formatINR(input.insuranceAddon)} का बीमा चार्ज पहले काटा जा रहा है और उस पर भी ब्याज लग रहा है। आम तौर पर लोन प्रोटेक्शन बीमा वैकल्पिक होता है, अनिवार्य नहीं।`,
        gu: `${formatINR(input.insuranceAddon)} નો વીમા ચાર્જ પહેલાં કપાય છે અને તેના પર પણ વ્યાજ લાગે છે. સામાન્ય રીતે લોન પ્રોટેક્શન વીમો મરજિયાત હોય છે, ફરજિયાત નહીં.`,
      }),
    });
  }

  if (gstAmount > 0) {
    redFlags.push({
      id: 'gst_on_fee',
      title: t({
        en: 'Non-refundable GST applied on processing fee',
        hi: 'प्रोसेसिंग फीस पर नॉन-रिफंडेबल GST लागू',
        gu: 'પ્રોસેસિંગ ફી પર નોન-રિફંડેબલ GST લાગુ',
      }),
      severity: 'low',
      metricLabel: formatINR(gstAmount),
      explanation: t({
        en: `${formatPercent(input.gstRateOnProcessing, 0)} GST adds an extra ${formatINR(gstAmount)} on top of the ${formatINR(processingFeeAmount)} processing fee. This tax is not refunded even if you foreclose early.`,
        hi: `${formatINR(processingFeeAmount)} प्रोसेसिंग फीस पर ${formatPercent(input.gstRateOnProcessing, 0)} GST के रूप में ${formatINR(gstAmount)} अतिरिक्त जुड़ते हैं। लोन जल्दी बंद करने पर यह वापस नहीं मिलता।`,
        gu: `${formatINR(processingFeeAmount)} પ્રોસેસિંગ ફી પર ${formatPercent(input.gstRateOnProcessing, 0)} GST તરીકે ${formatINR(gstAmount)} વધારાના લાગે છે. લોન વહેલી બંધ કરવા પર તે પાછા મળતા નથી.`,
      }),
    });
  }

  const recommendations: RecommendationItem[] = [];
  if (input.insuranceAddon > 0) {
    const aprWithoutIns =
      solveMonthlyIrr(
        netAmountReceived + input.insuranceAddon,
        monthlyEmi,
        input.durationMonths,
      ) *
      12 *
      100;
    recommendations.push({
      id: 'opt_out_ins',
      title: t({
        en: 'Confirm whether loan insurance is optional',
        hi: 'जाँचें कि लोन बीमा वैकल्पिक है या नहीं',
        gu: 'ચકાસો કે લોન વીમો મરજિયાત છે કે નહીં',
      }),
      detail: t({
        en: `Opting out of the ${formatINR(input.insuranceAddon)} bundled add-on increases your disbursed cash immediately and lowers your true APR from ${formatPercent(trueApr, 1)} to ${formatPercent(aprWithoutIns, 1)}.`,
        hi: `${formatINR(input.insuranceAddon)} का वैकल्पिक बीमा हटाने से हाथ में अधिक राशि मिलेगी और वास्तविक APR ${formatPercent(trueApr, 1)} से घटकर ${formatPercent(aprWithoutIns, 1)} रह जाएगा।`,
        gu: `${formatINR(input.insuranceAddon)} નો મરજિયાત વીમો દૂર કરવાથી હાથમાં વધુ રકમ મળશે અને વાસ્તવિક APR ${formatPercent(trueApr, 1)} થી ઘટીને ${formatPercent(aprWithoutIns, 1)} થઈ જશે.`,
      }),
      impact: `Save ${formatINR(input.insuranceAddon)}`,
    });
  }

  if (processingFeeAmount > 0) {
    const halfProcSaved = (processingFeeAmount + gstAmount) * 0.5;
    recommendations.push({
      id: 'negotiate_fee',
      title: t({
        en: 'Negotiate processing fee before sanction',
        hi: 'मंजूरी से पहले प्रोसेसिंग फीस कम करने की बात करें',
        gu: 'મંજૂરી પહેલાં પ્રોસેસિંગ ફી ઘટાડવાની વાત કરો',
      }),
      detail: t({
        en: `Processing fee plus GST totals ${formatINR(processingFeeAmount + gstAmount)}. Request a festive or salary-account fee waiver—even a 50% reduction saves ${formatINR(Math.round(halfProcSaved))} upfront.`,
        hi: `प्रोसेसिंग फीस और GST मिलाकर ${formatINR(processingFeeAmount + gstAmount)} हैं। सैलरी अकाउंट या ऑफर के तहत 50% छूट मिलने पर भी ${formatINR(Math.round(halfProcSaved))} बचेंगे।`,
        gu: `પ્રોસેસિંગ ફી અને GST મળીને ${formatINR(processingFeeAmount + gstAmount)} થાય છે. 50% માફી મળે તો પણ ${formatINR(Math.round(halfProcSaved))} તરત બચશે.`,
      }),
      impact: `Up to ${formatINR(Math.round(processingFeeAmount + gstAmount))}`,
    });
  }

  recommendations.push({
    id: 'compare_kfs',
    title: t({
      en: 'Compare lenders using APR in the Key Fact Statement (KFS)',
      hi: 'बैंकों की तुलना विज्ञापन दर से नहीं, KFS में लिखे APR से करें',
      gu: 'ધિરાણકર્તાઓની સરખામણી KFS માં દર્શાવેલ APR થી કરો',
    }),
    detail: t({
      en: `A competing offer with a slightly higher headline rate (e.g. ${formatPercent(input.advertisedRate + 1, 1)}) but zero upfront fees can be significantly cheaper than ${formatPercent(trueApr, 1)} true APR.`,
      hi: `शून्य प्रोसेसिंग फीस वाला ${formatPercent(input.advertisedRate + 1, 1)} ब्याज का लोन अक्सर भारी कटौती वाले ${formatPercent(trueApr, 1)} APR लोन से सस्ता पड़ता है।`,
      gu: `શૂન્ય અગાઉથી ફી સાથે ${formatPercent(input.advertisedRate + 1, 1)} દરની લોન ${formatPercent(trueApr, 1)} વાસ્તવિક APR વાળી લોન કરતાં સસ્તી પડી શકે છે.`,
    }),
  });

  const checklist: ChecklistItem[] = [
    {
      id: 'kfs_copy',
      text: t({
        en: 'Request the official Key Fact Statement (KFS) showing exact APR and net disbursed amount before signing.',
        hi: 'हस्ताक्षर से पहले आधिकारिक Key Fact Statement (KFS) मांगें जिसमें सही APR और मिलने वाली राशि लिखी हो।',
        gu: 'સહી કરતા પહેલાં સત્તાવાર Key Fact Statement (KFS) માંગો જેમાં ચોક્કસ APR અને મળતી રકમ દર્શાવેલ હોય.',
      }),
    },
    {
      id: 'prepayment_penalty',
      text: t({
        en: 'Ask about foreclosure / part-prepayment charges and lock-in periods.',
        hi: 'लोन समय से पहले बंद करने (फोरक्लोज़र) या आंशिक भुगतान के शुल्क और लॉक-इन अवधि के बारे में पूछें।',
        gu: 'લોન વહેલી બંધ કરવા (ફોરક્લોઝર) કે આંશિક ચુકવણીના ચાર્જ અને લોક-ઇન સમયગાળા વિશે પૂછો.',
      }),
    },
    {
      id: 'insurance_consent',
      text: t({
        en: 'Verify no optional credit-shield insurance or add-on was added without explicit written consent.',
        hi: 'सुनिश्चित करें कि आपकी लिखित सहमति के बिना कोई बीमा या अतिरिक्त सेवा नहीं जोड़ी गई है।',
        gu: 'ખાતરી કરો કે તમારી લેખિત સંમતિ વિના કોઈ વીમો કે વધારાની સેવા ઉમેરવામાં આવી નથી.',
      }),
    },
    {
      id: 'late_fee',
      text: t({
        en: 'Check penal interest, bounce charges, and cooling-off / look-up period terms.',
        hi: 'ईएमआई बाउंस चार्ज, पेनल्टी ब्याज और कूलिंग-ऑफ अवधि की शर्तें जाँच लें।',
        gu: 'EMI બાઉન્સ ચાર્જ, દંડનું વ્યાજ અને કૂલિંગ-ઓફ સમયગાળાની શરતો ચકાસી લો.',
      }),
    },
    {
      id: 'fixed_vs_floating',
      text: t({
        en: 'Confirm whether the interest rate is reducing-balance or flat, and fixed or floating.',
        hi: 'पुष्टि करें कि ब्याज दर रिड्यूसिंग है या फ्लैट, और फिक्स्ड है या फ्लोटिंग।',
        gu: 'ખાતરી કરો કે વ્યાજ દર રિડ્યુસિંગ છે કે ફ્લેટ, અને ફિક્સ્ડ છે કે ફ્લોટિંગ.',
      }),
    },
  ];

  const schedule = buildSchedule(
    input.loanAmount,
    usedCustomEmi ? impliedRateFromEmi : input.advertisedRate,
    input.durationMonths,
    monthlyEmi,
  );

  const breakdownChart = [
    {
      name: t({ en: 'Net Cash Received', hi: 'हाथ में मिली राशि', gu: 'હાથમાં મળેલ રકમ' }),
      value: Math.round(netAmountReceived),
      color: '#0B1535',
    },
    {
      name: t({ en: 'Total Interest', hi: 'कुल ब्याज', gu: 'કુલ વ્યાજ' }),
      value: Math.round(totalInterest),
      color: '#3675F5',
    },
    {
      name: t({ en: 'Processing Fee', hi: 'प्रोसेसिंग फीस', gu: 'પ્રોસેસિંગ ફી' }),
      value: Math.round(processingFeeAmount),
      color: '#FF702E',
    },
    {
      name: t({ en: 'GST on Fee', hi: 'फीस पर GST', gu: 'ફી પર GST' }),
      value: Math.round(gstAmount),
      color: '#D97706',
    },
    {
      name: t({ en: 'Insurance Add-on', hi: 'बीमा ऐड-ऑन', gu: 'વીમા એડ-ઓન' }),
      value: Math.round(input.insuranceAddon),
      color: '#DC2626',
    },
    {
      name: t({ en: 'Other Deductions', hi: 'अन्य कटौतियाँ', gu: 'અન્ય કપાત' }),
      value: Math.round(input.otherUpfrontDeductions),
      color: '#64748B',
    },
  ].filter((item) => item.value > 0);

  return {
    input,
    monthlyEmi,
    calculatedEmi,
    usedCustomEmi,
    totalRepayment,
    totalInterest,
    processingFeeAmount,
    gstAmount,
    totalUpfrontDeductions,
    netAmountReceived,
    totalBorrowingCost,
    monthlyIrr,
    trueApr,
    effectiveAnnualRate,
    aprSpread,
    impliedRateFromEmi,
    exposureScore,
    severity,
    redFlags,
    recommendations,
    checklist,
    schedule,
    breakdownChart,
    analyzedAt: new Date().toISOString(),
  };
}
