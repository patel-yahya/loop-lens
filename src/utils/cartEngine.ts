import type {
  CartAnalysisResult,
  CartFeeLine,
  CartInput,
  ChecklistItem,
  Language,
  RecommendationItem,
  RedFlagItem,
  Severity,
} from '../types/analysis';
import { formatINR, formatPercent } from './format';

export function validateCartInput(input: CartInput): string | null {
  if (!Number.isFinite(input.itemTotal) || input.itemTotal <= 0) {
    return 'Item total must be greater than ₹0.';
  }
  const fields = [
    input.smallCartFee,
    input.handlingFee,
    input.deliveryFee,
    input.surgeFee,
    input.otherFees,
    input.gstRate,
    input.manualGstAmount,
  ];
  if (fields.some((f) => !Number.isFinite(f) || f < 0)) {
    return 'Fee values and GST cannot be negative.';
  }
  return null;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function analyzeCart(input: CartInput, language: Language = 'en'): CartAnalysisResult {
  const t = <T extends Record<Language, string>>(obj: T) => obj[language];

  const taxableFeesSubtotal = round2(
    input.smallCartFee +
      input.handlingFee +
      input.deliveryFee +
      input.surgeFee +
      input.otherFees,
  );

  const gstOnFees = input.gstAutoMode
    ? round2((taxableFeesSubtotal * input.gstRate) / 100)
    : round2(input.manualGstAmount);

  const totalFees = round2(taxableFeesSubtotal + gstOnFees);
  const trueLandedCost = round2(input.itemTotal + totalFees);
  const feeLeakPercent = input.itemTotal > 0 ? (totalFees / input.itemTotal) * 100 : 0;
  const effectiveMultiplier = input.itemTotal > 0 ? trueLandedCost / input.itemTotal : 1;

  const severity: Severity =
    feeLeakPercent >= 18 ? 'high' : feeLeakPercent >= 8 ? 'moderate' : 'low';

  const makeLine = (
    key: CartFeeLine['key'],
    label: string,
    amount: number,
    color: string,
    taxable: boolean,
    note: string,
  ): CartFeeLine => ({
    id: key,
    key,
    label,
    amount: round2(amount),
    shareOfFees: totalFees > 0 ? (amount / totalFees) * 100 : 0,
    shareOfItemTotal: input.itemTotal > 0 ? (amount / input.itemTotal) * 100 : 0,
    color,
    taxable,
    note,
  });

  const feeLines: CartFeeLine[] = [
    makeLine(
      'smallCart',
      t({ en: 'Small-Cart Fee', hi: 'स्मॉल-कार्ट शुल्क', gu: 'સ્મોલ-કાર્ટ ફી' }),
      input.smallCartFee,
      '#FF702E',
      true,
      t({
        en: 'Penalty for ordering below minimum basket value.',
        hi: 'न्यूनतम ऑर्डर राशि से कम सामान लेने पर लगने वाला शुल्क।',
        gu: 'ન્યૂનતમ ઓર્ડર રકમ કરતાં ઓછા ઓર્ડર પર લાગતી ફી.',
      }),
    ),
    makeLine(
      'delivery',
      t({ en: 'Delivery Fee', hi: 'डिलीवरी शुल्क', gu: 'ડિલિવરી ફી' }),
      input.deliveryFee,
      '#3675F5',
      true,
      t({
        en: 'Standard last-mile delivery partner charge.',
        hi: 'डिलीवरी पार्टनर का मानक शुल्क।',
        gu: 'સામાન્ય ડિલિવરી ચાર્જ.',
      }),
    ),
    makeLine(
      'surge',
      t({ en: 'Surge / Rain Fee', hi: 'सर्ज / बारिश शुल्क', gu: 'સર્જ / વરસાદ ફી' }),
      input.surgeFee,
      '#DC2626',
      true,
      t({
        en: 'Peak-hour or weather-based dynamic surcharge.',
        hi: 'व्यस्त समय या खराब मौसम के कारण अतिरिक्त शुल्क।',
        gu: 'પીક-અવર કે વરસાદના કારણે વધારાનો ચાર્જ.',
      }),
    ),
    makeLine(
      'gst',
      t({
        en: input.gstAutoMode
          ? `GST on Fees (${input.gstRate}%)`
          : 'GST on Applicable Fees',
        hi: input.gstAutoMode
          ? `शुल्कों पर GST (${input.gstRate}%)`
          : 'लागू शुल्कों पर GST',
        gu: input.gstAutoMode
          ? `ફી પર GST (${input.gstRate}%)`
          : 'લાગુ ફી પર GST',
      }),
      gstOnFees,
      '#D97706',
      false,
      t({
        en: 'Tax levied on platform, delivery, handling, and surge fees.',
        hi: 'प्लेटफ़ॉर्म, डिलीवरी, हैंडलिंग और सर्ज शुल्क पर लगने वाला टैक्स।',
        gu: 'પ્લેટફોર્મ, ડિલિવરી, હેન્ડલિંગ અને સર્જ ફી પર લાગતો ટેક્સ.',
      }),
    ),
    makeLine(
      'handling',
      t({ en: 'Handling / Platform Fee', hi: 'हैंडलिंग / प्लेटफ़ॉर्म शुल्क', gu: 'હેન્ડલિંગ / પ્લેટફોર્મ ફી' }),
      input.handlingFee,
      '#0B1535',
      true,
      t({
        en: 'Added at checkout regardless of subscription or basket size.',
        hi: 'चेकआउट पर जुड़ने वाला अतिरिक्त प्लेटफ़ॉर्म/पैकिंग शुल्क।',
        gu: 'ચેકઆઉટ સમયે ઉમેરાતી પ્લેટફોર્મ/હેન્ડલિંગ ફી.',
      }),
    ),
    makeLine(
      'other',
      t({ en: 'Other Charges', hi: 'अन्य शुल्क', gu: 'અન્ય ચાર્જ' }),
      input.otherFees,
      '#64748B',
      true,
      t({
        en: 'Packaging, priority dispatch, or payment handling fees.',
        hi: 'पैकेजिंग, प्रायोरिटी डिलीवरी या अन्य अतिरिक्त चार्ज।',
        gu: 'પેકેજિંગ, પ્રાયોરિટી ડિલિવરી કે અન્ય વધારાના ચાર્જ.',
      }),
    ),
  ].filter((line) => line.amount > 0);

  feeLines.sort((a, b) => b.amount - a.amount);

  const redFlags: RedFlagItem[] = [];

  if (feeLeakPercent >= 12) {
    redFlags.push({
      id: 'high_fee_leak',
      title: t({
        en: 'Stacked checkout fees create severe price inflation',
        hi: 'चेकआउट पर जुड़े शुल्कों से बिल बहुत बढ़ गया है',
        gu: 'ચેકઆઉટ પર ઉમેરાયેલી ફીથી બિલ ઘણું વધી ગયું છે',
      }),
      severity: feeLeakPercent >= 18 ? 'high' : 'moderate',
      metricLabel: `${formatPercent(feeLeakPercent, 1)} fee-leak`,
      explanation: t({
        en: `You are paying ${formatINR(totalFees, 2)} in extra charges on a ${formatINR(input.itemTotal, 2)} basket—that is ${formatPercent(feeLeakPercent, 1)} more than the advertised item total.`,
        hi: `${formatINR(input.itemTotal, 2)} के सामान पर आप ${formatINR(totalFees, 2)} अतिरिक्त शुल्क दे रहे हैं—जो मूल कीमत से ${formatPercent(feeLeakPercent, 1)} अधिक है।`,
        gu: `${formatINR(input.itemTotal, 2)} ના સામાન પર તમે ${formatINR(totalFees, 2)} વધારાની ફી ચૂકવી રહ્યા છો—જે મૂળ કિંમત કરતાં ${formatPercent(feeLeakPercent, 1)} વધુ છે.`,
      }),
    });
  }

  if (input.smallCartFee > 0) {
    const gap = Math.max(0, input.smallCartThreshold - input.itemTotal);
    const feeWithGst = round2(input.smallCartFee * (1 + (input.gstAutoMode ? input.gstRate / 100 : 0)));
    redFlags.push({
      id: 'small_cart_penalty',
      title: t({
        en: 'Small-cart penalty applies to this order',
        hi: 'इस ऑर्डर पर स्मॉल-कार्ट जुर्माना लग रहा है',
        gu: 'આ ઓર્ડર પર સ્મોલ-કાર્ટ દંડ લાગી રહ્યો છે',
      }),
      severity: input.smallCartFee / input.itemTotal >= 0.06 ? 'high' : 'moderate',
      metricLabel: formatINR(input.smallCartFee, 2),
      explanation: t({
        en:
          gap > 0
            ? `Your cart is ${formatINR(gap, 0)} short of the ${formatINR(input.smallCartThreshold, 0)} threshold, triggering a ${formatINR(input.smallCartFee, 2)} fee (${formatINR(feeWithGst, 2)} including GST) for zero extra goods.`
            : `A ${formatINR(input.smallCartFee, 2)} small-cart charge (${formatINR(feeWithGst, 2)} with GST) adds pure friction without adding any item value.`,
        hi:
          gap > 0
            ? `आपका कार्ट ${formatINR(input.smallCartThreshold, 0)} सीमा से ${formatINR(gap, 0)} कम है, जिससे बिना किसी अतिरिक्त सामान के ${formatINR(input.smallCartFee, 2)} (GST सहित ${formatINR(feeWithGst, 2)}) शुल्क लग रहा है।`
            : `${formatINR(input.smallCartFee, 2)} का स्मॉल-कार्ट शुल्क बिना किसी सामान के बिल बढ़ा रहा है।`,
        gu:
          gap > 0
            ? `તમારું કાર્ટ ${formatINR(input.smallCartThreshold, 0)} ની મર્યાદાથી ${formatINR(gap, 0)} ઓછું છે, જેના કારણે કોઈ વધારાના સામાન વિના ${formatINR(input.smallCartFee, 2)} (GST સાથે ${formatINR(feeWithGst, 2)}) ફી લાગે છે.`
            : `${formatINR(input.smallCartFee, 2)} ની સ્મોલ-કાર્ટ ફી કોઈ વસ્તુ વિના બિલ વધારી રહી છે.`,
      }),
    });
  }

  if (input.surgeFee > 0) {
    const surgeWithGst = round2(input.surgeFee * (1 + (input.gstAutoMode ? input.gstRate / 100 : 0)));
    redFlags.push({
      id: 'surge_surcharge',
      title: t({
        en: 'Dynamic surge / rain fee active',
        hi: 'अस्थायी सर्ज / बारिश शुल्क सक्रिय है',
        gu: 'અસ્થાયી સર્જ / વરસાદ ફી લાગુ છે',
      }),
      severity: 'moderate',
      metricLabel: formatINR(input.surgeFee, 2),
      explanation: t({
        en: `Ordering during peak demand or rain adds ${formatINR(input.surgeFee, 2)} (${formatINR(surgeWithGst, 2)} with GST). Waiting for an off-peak slot usually removes this fee completely.`,
        hi: `पीक समय या बारिश के कारण ${formatINR(input.surgeFee, 2)} (GST सहित ${formatINR(surgeWithGst, 2)}) अतिरिक्त लग रहा है। सामान्य समय में यह हट जाता है।`,
        gu: `પીક સમય કે વરસાદના કારણે ${formatINR(input.surgeFee, 2)} (GST સાથે ${formatINR(surgeWithGst, 2)}) વધારાના લાગે છે. સામાન્ય સમયે આ ફી હટી જાય છે.`,
      }),
    });
  }

  if (gstOnFees > 0) {
    redFlags.push({
      id: 'tax_compounding',
      title: t({
        en: 'GST compounds on top of every checkout fee',
        hi: 'हर चेकआउट शुल्क के ऊपर अतिरिक्त GST लग रहा है',
        gu: 'દરેક ચેકઆઉટ ફી પર વધારાનો GST લાગી રહ્યો છે',
      }),
      severity: 'low',
      metricLabel: formatINR(gstOnFees, 2),
      explanation: t({
        en: `Each rupee of delivery, small-cart, handling, and surge fees also triggers ${formatPercent(input.gstRate, 0)} GST—adding ${formatINR(gstOnFees, 2)} in secondary tax.`,
        hi: `डिलीवरी, स्मॉल-कार्ट, हैंडलिंग और सर्ज शुल्क के हर रुपये पर ${formatPercent(input.gstRate, 0)} GST जुड़कर ${formatINR(gstOnFees, 2)} और बढ़ाता है।`,
        gu: `ડિલિવરી, સ્મોલ-કાર્ટ, હેન્ડલિંગ અને સર્જ ફી પર ${formatPercent(input.gstRate, 0)} GST લાગતા ${formatINR(gstOnFees, 2)} વધુ ઉમેરાય છે.`,
      }),
    });
  }

  const recommendations: RecommendationItem[] = [];
  let potentialSavings = 0;
  const gstMult = input.gstAutoMode ? 1 + input.gstRate / 100 : 1;

  if (input.smallCartFee > 0) {
    const gap = Math.max(0, input.smallCartThreshold - input.itemTotal);
    const saved = round2(input.smallCartFee * gstMult);
    potentialSavings += saved;
    recommendations.push({
      id: 'cross_threshold',
      title: t({
        en:
          gap > 0
            ? `Add ${formatINR(gap, 0)} of everyday essentials to waive the small-cart fee`
            : 'Combine items to cross the minimum basket threshold',
        hi:
          gap > 0
            ? `स्मॉल-कार्ट शुल्क बचाने के लिए ${formatINR(gap, 0)} का ज़रूरी सामान जोड़ें`
            : 'न्यूनतम कार्ट सीमा पार करने के लिए ऑर्डर साथ में करें',
        gu:
          gap > 0
            ? `સ્મોલ-કાર્ટ ફી બચાવવા ${formatINR(gap, 0)} ની જરૂરી વસ્તુ ઉમેરો`
            : 'ન્યૂનતમ કાર્ટ મર્યાદા પાર કરવા ઓર્ડર ભેગા કરો',
      }),
      detail: t({
        en:
          gap > 0
            ? `Adding ${formatINR(gap, 0)} of staples you will actually use removes ${formatINR(saved, 2)} (fee + GST), so the net extra spend is only ${formatINR(Math.max(0, gap - saved), 2)}.`
            : `Bundling household staples removes ${formatINR(saved, 2)} in avoidable fee + GST.`,
        hi:
          gap > 0
            ? `${formatINR(gap, 0)} का उपयोगी सामान जोड़ने पर ${formatINR(saved, 2)} (शुल्क + GST) माफ होंगे, यानी वास्तविक अतिरिक्त खर्च सिर्फ ${formatINR(Math.max(0, gap - saved), 2)} होगा।`
            : `ज़रूरी सामान साथ में मँगवाने से ${formatINR(saved, 2)} (शुल्क + GST) सीधे बचते हैं।`,
        gu:
          gap > 0
            ? `${formatINR(gap, 0)} ની ઉપયોગી વસ્તુ ઉમેરવાથી ${formatINR(saved, 2)} (ફી + GST) બચશે, એટલે ખરો વધારાનો ખર્ચ માત્ર ${formatINR(Math.max(0, gap - saved), 2)} રહેશે.`
            : `જરૂરી વસ્તુઓ સાથે મંગાવવાથી ${formatINR(saved, 2)} (ફી + GST) બચે છે.`,
      }),
      impact: `Save ${formatINR(saved, 2)}`,
    });
  }

  if (input.surgeFee > 0) {
    const saved = round2(input.surgeFee * gstMult);
    potentialSavings += saved;
    recommendations.push({
      id: 'avoid_surge',
      title: t({
        en: 'Wait for a no-surge delivery slot',
        hi: 'बिना सर्ज वाले सामान्य समय में ऑर्डर करें',
        gu: 'સર્જ વગરના સામાન્ય સમયે ઓર્ડર કરો',
      }),
      detail: t({
        en: `If this order is not urgent, scheduling outside peak dinner or rain hours eliminates ${formatINR(input.surgeFee, 2)} plus ${formatINR(round2(saved - input.surgeFee), 2)} in GST.`,
        hi: `यदि ऑर्डर तुरंत ज़रूरी नहीं है, तो व्यस्त समय के बाद ऑर्डर करने पर ${formatINR(saved, 2)} (GST सहित) की सीधी बचत होगी।`,
        gu: `જો ઓર્ડર તાત્કાલિક જરૂરી ન હોય, તો પીક સમય પછી ઓર્ડર કરવાથી ${formatINR(saved, 2)} (GST સાથે) સીધા બચશે.`,
      }),
      impact: `Save ${formatINR(saved, 2)}`,
    });
  }

  if (input.deliveryFee > 0) {
    const saved = round2(input.deliveryFee * gstMult);
    potentialSavings += saved;
    recommendations.push({
      id: 'compare_delivery',
      title: t({
        en: 'Compare standard delivery, pickup, or direct store pricing',
        hi: 'स्टैंडर्ड डिलीवरी, पिकअप या नजदीकी दुकान से कीमत की तुलना करें',
        gu: 'સ્ટાન્ડર્ડ ડિલિવરી, પિકઅપ અથવા નજીકની દુકાન સાથે ભાવ સરખાવો',
      }),
      detail: t({
        en: `Switching from express delivery to a scheduled slot, self-pickup, or a local neighborhood store can eliminate ${formatINR(saved, 2)} in delivery fee + GST.`,
        hi: `एक्सप्रेस डिलीवरी की जगह सामान्य स्लॉट या नज़दीकी स्टोर चुनने से ${formatINR(saved, 2)} तक बच सकते हैं।`,
        gu: `એક્સપ્રેસ ડિલિવરીને બદલે સામાન્ય સ્લોટ કે નજીકની દુકાન પસંદ કરવાથી ${formatINR(saved, 2)} સુધી બચી શકે છે.`,
      }),
      impact: `Up to ${formatINR(saved, 2)}`,
    });
  }

  const checklist: ChecklistItem[] = [
    {
      id: 'expand_taxes',
      text: t({
        en: 'Tap the “Taxes & Charges” info icon on checkout to inspect every individual fee line.',
        hi: 'चेकआउट पर “Taxes & Charges” खोलकर हर छोटे शुल्क को अलग-अलग देखें।',
        gu: 'ચેકઆઉટ પર “Taxes & Charges” ખોલીને દરેક ફી અલગથી તપાસો.',
      }),
    },
    {
      id: 'check_tips_addons',
      text: t({
        en: 'Check for pre-ticked add-ons such as priority delivery, donations, or packaging protection.',
        hi: 'पहले से टिक किए गए ऐड-ऑन (जैसे प्रायोरिटी डिलीवरी, डोनेशन या पैकेजिंग चार्ज) जाँच लें।',
        gu: 'પહેલેથી ટિક કરેલા એડ-ઓન (જેમ કે પ્રાયોરિટી ડિલિવરી, ડોનેશન કે પેકેજિંગ ચાર્જ) ચકાસો.',
      }),
    },
    {
      id: 'check_menu_markup',
      text: t({
        en: 'Compare item unit prices against MRP or direct store menus (some apps also inflate base item prices).',
        hi: 'सामान की कीमत की तुलना MRP या दुकान की असली कीमत से करें।',
        gu: 'વસ્તુની કિંમતની સરખામણી MRP અથવા સીધા સ્ટોરના ભાવ સાથે કરો.',
      }),
    },
    {
      id: 'coupon_check',
      text: t({
        en: 'Verify whether applying a “free delivery” coupon removes a better flat discount coupon.',
        hi: 'जाँचें कि “फ्री डिलीवरी” कूपन लगाने से कोई बड़ा डिस्काउंट कूपन हट तो नहीं गया।',
        gu: 'તપાસો કે “ફ્રી ડિલિવરી” કૂપન લગાવવાથી કોઈ વધુ સારું ડિસ્કાઉન્ટ કૂપન નીકળી તો નથી ગયું.',
      }),
    },
  ];

  return {
    input,
    taxableFeesSubtotal,
    gstOnFees,
    totalFees,
    trueLandedCost,
    feeLeakPercent,
    effectiveMultiplier,
    severity,
    feeLines,
    redFlags,
    recommendations,
    checklist,
    potentialSavings: round2(potentialSavings),
    analyzedAt: new Date().toISOString(),
  };
}
