import type { Language } from '../types/analysis';

export interface Translations {
  tagline: string;
  disclaimer: string;
  sessionPrivacyShort: string;
  nav: {
    home: string;
    howItWorks: string;
    features: string;
    about: string;
    getStarted: string;
    overview: string;
    loanAnalyzer: string;
    insuranceAnalyzer: string;
    cartAnalyzer: string;
    termsAnalyzer: string;
    history: string;
    settings: string;
    backToSite: string;
  };
  hero: {
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    openToolLabel: string;
    previewTitle: string;
    previewSubtitle: string;
  };
  problem: {
    heading: string;
    subheading: string;
    items: Array<{ number: string; title: string; detail: string; stat: string }>;
  };
  solution: {
    heading: string;
    subheading: string;
    openTool: string;
    loanTitle: string;
    loanDesc: string;
    insuranceTitle: string;
    insuranceDesc: string;
    cartTitle: string;
    cartDesc: string;
    termsTitle: string;
    termsDesc: string;
  };
  howItWorks: {
    heading: string;
    subheading: string;
    steps: Array<{ num: string; title: string; desc: string }>;
  };
  trust: {
    heading: string;
    subheading: string;
    aboutBody: string;
    pillars: Array<{ title: string; desc: string }>;
  };
  finalCta: {
    heading: string;
    sub: string;
    button: string;
  };
  dashboard: {
    welcome: string;
    subtitle: string;
    totalAnalyses: string;
    highRiskFound: string;
    avgAprSpread: string;
    avgFeeLeak: string;
    quickAccess: string;
    recentAnalyses: string;
    riskOverview: string;
    recentActivity: string;
    viewAll: string;
    open: string;
  };
  results: {
    headlineVsReality: string;
    overallScore: string;
    whatThisMeans: string;
    formulaUsed: string;
    financialBreakdown: string;
    detectedRedFlags: string;
    noRedFlags: string;
    highlightedSource: string;
    plainExplanations: string;
    recommendedActions: string;
    checklistTitle: string;
    checklistProgress: string;
    downloadReport: string;
    printReport: string;
    htmlReport: string;
    txtReport: string;
    jsonReport: string;
  };
  common: {
    analyze: string;
    reset: string;
    uploadFile: string;
    processing: string;
    search: string;
    all: string;
    loan: string;
    insurance: string;
    cart: string;
    terms: string;
    delete: string;
    clearAll: string;
    geminiAssisted: string;
    deterministicFormula: string;
    localSessionBadge: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    tagline: 'See Beyond the Fine Print.',
    disclaimer:
      'This tool is informational and is not financial, legal, or insurance advice. Always verify important terms with the relevant provider.',
    sessionPrivacyShort: 'Documents stay on your device. Only locally extracted, personal-data-masked text is sent for transient Gemini assisted checks.',
    nav: {
      home: 'Home',
      howItWorks: 'How It Works',
      features: 'Features',
      about: 'About',
      getStarted: 'Get Started',
      overview: 'Overview',
      loanAnalyzer: 'Loan Analyzer',
      insuranceAnalyzer: 'Insurance Analyzer',
      cartAnalyzer: 'Cart Analyzer',
      termsAnalyzer: 'Terms Analyzer',
      history: 'Analysis History',
      settings: 'Settings',
      backToSite: 'Back to Home',
    },
    hero: {
      headline: "Don't Sign What You Don't Understand.",
      subheadline:
        "Hidden charges, complicated policies, misleading interest rates. Loop Lens reveals what the fine print doesn't make obvious.",
      primaryCta: 'Analyze Now',
      secondaryCta: 'Explore Features',
      openToolLabel: 'Open an analyzer directly:',
      previewTitle: 'Unified Financial Audit Snapshot',
      previewSubtitle: 'Illustrative examples across all three modules',
    },
    problem: {
      heading: 'Why headline numbers rarely match what you pay.',
      subheading:
        'Everyday financial agreements scatter critical costs and restrictions across footnotes, schedules, and collapsed checkout drawers.',
      items: [
        {
          number: '01',
          title: 'Loans hide their actual borrowing costs.',
          detail:
            'Upfront processing fees, GST, and bundled credit insurance shrink the cash deposited in your account—while you still pay interest on the full sanctioned amount.',
          stat: '15.0% headline → 22.6% true APR',
        },
        {
          number: '02',
          title: 'Insurance policies bury claim conditions.',
          detail:
            'Daily room-rent caps, proportionate deductions, mandatory co-payments, and 48-month waiting periods are rarely obvious until a hospital bill arrives.',
          stat: 'Up to 50% linked bill deduction',
        },
        {
          number: '03',
          title: 'Online carts stack unexpected checkout fees.',
          detail:
            'Small-cart penalties, handling fees, dynamic rain/surge surcharges, and 18% GST on top of every fee quietly push final totals sharply higher.',
          stat: '₹420 items → ₹532.10 payable (+26.7%)',
        },
      ],
    },
    solution: {
      heading: 'One transparency engine. Four consumer tools.',
      subheading:
        'Inspect loans, insurance wordings, online shopping bills, and general terms—converting every file to masked text locally before analysis.',
      openTool: 'Open Analyzer',
      loanTitle: 'Loan Analyzer',
      loanDesc:
        'Enter offer terms or upload a Key Fact Statement (KFS) to compute true IRR-based APR, net cash received, total deductions, and lender questions.',
      insuranceTitle: 'Insurance Policy Analyzer',
      insuranceDesc:
        'Upload a policy PDF or paste clauses to detect waiting periods, room-rent caps, co-payments, and sub-limits—linked straight to exact source text.',
      cartTitle: 'E-commerce Cart Analyzer',
      cartDesc:
        'Break down item totals, small-cart penalties, handling, delivery, surge charges, and compounding GST—including checkout screenshots.',
      termsTitle: 'Terms & Conditions Analyzer',
      termsDesc:
        'Upload any PDF, scanned agreement, screenshot, or paste terms & conditions to flag auto-renewals, hidden fees, lock-ins, and one-sided waivers.',
    },
    howItWorks: {
      heading: 'How Loop Lens works',
      subheading: 'Five clear steps from raw agreement to confident decision.',
      steps: [
        {
          num: '01',
          title: 'Upload or enter information',
          desc: 'Type figures manually, paste policy text, or upload a PDF, TXT, or CSV file directly in your browser.',
        },
        {
          num: '02',
          title: 'Analyze deterministically',
          desc: 'Dedicated math formulas (IRR, GST compounding) and a transparent rule library evaluate your inputs.',
        },
        {
          num: '03',
          title: 'Discover hidden risks & charges',
          desc: 'See exact APR spreads, weighted Claim-Risk scores, and fee-leak percentages in Headline vs Reality cards.',
        },
        {
          num: '04',
          title: 'Understand the findings',
          desc: 'Read plain-language explanations in English, Hindi, or Gujarati alongside highlighted original source text.',
        },
        {
          num: '05',
          title: 'Make an informed decision',
          desc: 'Work through the before-you-sign checklist and download a structured report before paying or signing.',
        },
      ],
    },
    trust: {
      heading: 'Built for clarity, accuracy, and privacy.',
      subheading: 'About Loop Lens',
      aboutBody:
        'Loop Lens exists to give students, families, first-time borrowers, and everyday shoppers the same analytical clarity institutions hold. Every number is derived from exact financial formulas, and every flagged insurance restriction links back to verbatim policy wording—never invented terms.',
      pillars: [
        {
          title: 'Transparent calculations',
          desc: 'Exact monthly IRR bisection for loan APR, inspectable JSON rule weights for insurance, and itemized tax math for carts.',
        },
        {
          title: 'Source-linked findings',
          desc: 'Every detected policy restriction highlights the exact sentence in your document so you can verify it yourself.',
        },
        {
          title: 'Privacy-conscious processing',
          desc: 'Documents stay inside your current browser session. No bank logins, Aadhaar numbers, or permanent uploads required.',
        },
        {
          title: 'Accessible language',
          desc: 'Switch seamlessly between English, Hindi (हिन्दी), and Gujarati (ગુજરાતી) with everyday explanations anyone can follow.',
        },
      ],
    },
    finalCta: {
      heading: 'Understand Before You Commit.',
      sub: 'Analyze your own loan offer, insurance wording, or online checkout bill in seconds—no account required.',
      button: 'Launch Loop Lens',
    },
    dashboard: {
      welcome: 'Financial Transparency Workspace',
      subtitle: 'Audit loans, insurance clauses, and checkout carts from one place.',
      totalAnalyses: 'Analyses in Session',
      highRiskFound: 'High-Risk Audits',
      avgAprSpread: 'Avg. Loan APR Spread',
      avgFeeLeak: 'Avg. Cart Fee-Leak',
      quickAccess: 'Analyzers',
      recentAnalyses: 'Recent Analyses',
      riskOverview: 'Risk Distribution Overview',
      recentActivity: 'Recent Activity',
      viewAll: 'View History',
      open: 'Open',
    },
    results: {
      headlineVsReality: 'Headline vs Reality',
      overallScore: 'Overall Assessment Score',
      whatThisMeans: 'What this score means',
      formulaUsed: 'Formula',
      financialBreakdown: 'Detailed Breakdown',
      detectedRedFlags: 'Detected Red Flags',
      noRedFlags: 'No high-impact red flags matched for the entered inputs.',
      highlightedSource: 'Source Clauses & Fee Ledger',
      plainExplanations: 'Plain-Language Explanations',
      recommendedActions: 'Recommended Actions',
      checklistTitle: 'Before You Sign / Pay Checklist',
      checklistProgress: 'verified',
      downloadReport: 'Download Report',
      printReport: 'Print View',
      htmlReport: 'Printable HTML Report (.html)',
      txtReport: 'Plain-Text Summary (.txt)',
      jsonReport: 'Structured Audit Data (.json)',
    },
    common: {
      analyze: 'Run Analysis',
      reset: 'Reset',
      uploadFile: 'Upload File',
      processing: 'Extracting text…',
      search: 'Search analyses…',
      all: 'All',
      loan: 'Loan',
      insurance: 'Insurance',
      cart: 'Cart',
      terms: 'Terms',
      delete: 'Remove',
      clearAll: 'Clear All',
      geminiAssisted: 'Gemini assisted',
      deterministicFormula: 'Deterministic formula',
      localSessionBadge: 'Session-only · No permanent storage',
    },
  },
  hi: {
    tagline: 'बारीक शर्तों के पार देखें।',
    disclaimer:
      'यह टूल केवल जानकारी के लिए है और वित्तीय, कानूनी या बीमा सलाह नहीं है। किसी भी निर्णय से पहले संबंधित कंपनी से महत्वपूर्ण शर्तों की पुष्टि करें।',
    sessionPrivacyShort: 'दस्तावेज़ आपके डिवाइस पर ही रहते हैं। केवल स्थानीय रूप से निकाला गया, व्यक्तिगत डेटा छिपा हुआ टेक्स्ट ही अस्थायी Gemini assisted जाँच के लिए भेजा जाता है।',
    nav: {
      home: 'होम',
      howItWorks: 'यह कैसे काम करता है',
      features: 'विशेषताएँ',
      about: 'परिचय',
      getStarted: 'शुरू करें',
      overview: 'ओवरव्यू',
      loanAnalyzer: 'लोन विश्लेषक',
      insuranceAnalyzer: 'बीमा विश्लेषक',
      cartAnalyzer: 'कार्ट विश्लेषक',
      termsAnalyzer: 'शर्तें (T&C) विश्लेषक',
      history: 'विश्लेषण इतिहास',
      settings: 'सेटिंग्स',
      backToSite: 'होम पेज पर जाएँ',
    },
    hero: {
      headline: 'जो समझ न आए, उस पर हस्ताक्षर न करें।',
      subheadline:
        'छिपे हुए शुल्क, जटिल पॉलिसी शर्तें और भ्रामक ब्याज दरें। Loop Lens वह सब दिखाता है जो बारीक लिखावट में छिपा रहता है।',
      primaryCta: 'अभी जाँचें',
      secondaryCta: 'सुविधाएँ देखें',
      openToolLabel: 'सीधे विश्लेषक खोलें:',
      previewTitle: 'एकीकृत वित्तीय पारदर्शिता झलक',
      previewSubtitle: 'तीनों मॉड्यूल के उदाहरण आधारित परिणाम',
    },
    problem: {
      heading: 'दिखाई गई कीमत और असली भुगतान में फर्क क्यों होता है।',
      subheading:
        'रोज़मर्रा के वित्तीय समझौतों में ज़रूरी शुल्क और शर्तें फुटनोट्स, अनुसूचियों और चेकआउट विवरणों में छिपी होती हैं।',
      items: [
        {
          number: '01',
          title: 'लोन अपनी असली लागत छिपाते हैं।',
          detail:
            'प्रोसेसिंग फीस, GST और साथ जोड़ा गया बीमा हाथ में मिलने वाली राशि घटा देते हैं, जबकि ब्याज पूरे मंजूर लोन पर देना पड़ता है।',
          stat: '15.0% दर → 22.6% वास्तविक APR',
        },
        {
          number: '02',
          title: 'बीमा पॉलिसियों में जटिल शर्तें छिपी होती हैं।',
          detail:
            'कमरे के किराए की सीमा, आनुपातिक कटौती, अनिवार्य को-पे और 48-महीने की प्रतीक्षा अवधि का पता अक्सर अस्पताल के बिल के समय चलता है।',
          stat: 'संबंधित बिल पर 50% तक कटौती',
        },
        {
          number: '03',
          title: 'ऑनलाइन कार्ट में अनचाहे शुल्क जुड़ जाते हैं।',
          detail:
            'स्मॉल-कार्ट फीस, हैंडलिंग चार्ज, बारिश/सर्ज शुल्क और हर शुल्क पर 18% GST मिलकर अंतिम बिल को बहुत बढ़ा देते हैं।',
          stat: '₹420 सामान → ₹532.10 बिल (+26.7%)',
        },
      ],
    },
    solution: {
      heading: 'एक पारदर्शिता मंच। चार उपभोक्ता उपकरण।',
      subheading:
        'लोन, बीमा, ऑनलाइन बिल और सामान्य शर्तों की जाँच करें—हर फ़ाइल पहले आपके ब्राउज़र में ही सुरक्षित टेक्स्ट में बदलती है।',
      openTool: 'टूल खोलें',
      loanTitle: 'लोन विश्लेषक',
      loanDesc:
        'लोन विवरण दर्ज करें या KFS अपलोड करें और वास्तविक IRR-आधारित APR, हाथ में मिली राशि, कटौतियाँ व पूछने योग्य प्रश्न जानें।',
      insuranceTitle: 'बीमा पॉलिसी विश्लेषक',
      insuranceDesc:
        'पॉलिसी PDF अपलोड करें या टेक्स्ट पेस्ट करें ताकि प्रतीक्षा अवधि, रूम-रेंट कैप, को-पे और उप-सीमाएँ मूल वाक्य के साथ दिखें।',
      cartTitle: 'ई-कॉमर्स कार्ट विश्लेषक',
      cartDesc:
        'स्मॉल-कार्ट, हैंडलिंग, डिलीवरी, सर्ज शुल्क और GST का पूरा विवरण देखें—चेकआउट स्क्रीनशॉट अपलोड सहित।',
      termsTitle: 'नियम और शर्तें (T&C) विश्लेषक',
      termsDesc:
        'कोई भी PDF, स्कैन समझौता या स्क्रीनशॉट अपलोड करें और ऑटो-रिन्यूअल, छिपे शुल्क, लॉक-इन व एकतरफ़ा शर्तों को पहचानें।',
    },
    howItWorks: {
      heading: 'Loop Lens कैसे काम करता है',
      subheading: 'समझौते से सही निर्णय तक पाँच सरल चरण।',
      steps: [
        { num: '01', title: 'जानकारी दर्ज या अपलोड करें', desc: 'राशि लिखें, पॉलिसी टेक्स्ट पेस्ट करें या PDF/TXT/CSV अपलोड करें।' },
        { num: '02', title: 'सटीक विश्लेषण करें', desc: 'IRR सूत्र, टैक्स गणना और पारदर्शी नियम लाइब्रेरी से तुरंत जाँच होती है।' },
        { num: '03', title: 'छिपे जोखिम और शुल्क देखें', desc: 'शीर्षक बनाम हकीकत कार्ड में असली APR, क्लेम-रिस्क स्कोर और Fee-Leak देखें।' },
        { num: '04', title: 'सरल भाषा में समझें', desc: 'अंग्रेज़ी, हिन्दी या गुजराती में आसान व्याख्या और हाइलाइट किया मूल पाठ पढ़ें।' },
        { num: '05', title: 'सोच-समझकर निर्णय लें', desc: 'हस्ताक्षर से पहले की चेकलिस्ट जाँचें और पूरी रिपोर्ट डाउनलोड करें।' },
      ],
    },
    trust: {
      heading: 'स्पष्टता, सटीकता और गोपनीयता के लिए निर्मित।',
      subheading: 'Loop Lens के बारे में',
      aboutBody:
        'Loop Lens छात्रों, परिवारों, पहली बार लोन लेने वालों और आम ग्राहकों को आसान वित्तीय स्पष्टता देने के लिए बनाया गया है। हर गणना प्रमाणित गणित पर आधारित है और हर बीमा शर्त आपके मूल दस्तावेज़ के सटीक वाक्य से जुड़ी होती है।',
      pillars: [
        { title: 'पारदर्शी गणनाएँ', desc: 'लोन APR के लिए सटीक IRR गणना, बीमा के लिए दृश्यमान नियम भार और कार्ट के लिए स्पष्ट टैक्स विवरण।' },
        { title: 'स्रोत से जुड़े निष्कर्ष', desc: 'हर पहचानी गई पॉलिसी शर्त मूल वाक्य को हाइलाइट करके दिखाती है।' },
        { title: 'गोपनीय प्रोसेसिंग', desc: 'दस्तावेज़ केवल आपके ब्राउज़र सत्र में रहते हैं। बैंक लॉगिन या स्थायी अपलोड की आवश्यकता नहीं।' },
        { title: 'सरल स्थानीय भाषा', desc: 'अंग्रेज़ी, हिन्दी और गुजराती में तुरंत बदलें।' },
      ],
    },
    finalCta: {
      heading: 'सहमति देने से पहले पूरी बात समझें।',
      sub: 'अपना लोन ऑफर, बीमा दस्तावेज़ या ऑनलाइन बिल कुछ सेकंड में जाँचें—बिना किसी अकाउंट के।',
      button: 'Loop Lens शुरू करें',
    },
    dashboard: {
      welcome: 'वित्तीय पारदर्शिता डैशबोर्ड',
      subtitle: 'एक ही स्थान से लोन, बीमा शर्तें और ऑनलाइन कार्ट शुल्क जाँचें।',
      totalAnalyses: 'कुल विश्लेषण (सत्र)',
      highRiskFound: 'उच्च जोखिम जाँचें',
      avgAprSpread: 'औसत APR अंतर',
      avgFeeLeak: 'औसत कार्ट Fee-Leak',
      quickAccess: 'विश्लेषक',
      recentAnalyses: 'हालिया विश्लेषण',
      riskOverview: 'जोखिम वितरण सारांश',
      recentActivity: 'हाल की गतिविधि',
      viewAll: 'इतिहास देखें',
      open: 'खोलें',
    },
    results: {
      headlineVsReality: 'दिखावा बनाम हकीकत',
      overallScore: 'कुल जोखिम / लागत स्कोर',
      whatThisMeans: 'इस स्कोर का अर्थ',
      formulaUsed: 'सूत्र',
      financialBreakdown: 'विस्तृत विवरण',
      detectedRedFlags: 'पहचाने गए रेड फ्लैग',
      noRedFlags: 'दर्ज विवरण में कोई बड़ा रेड फ्लैग नहीं मिला।',
      highlightedSource: 'मूल शर्तें और शुल्क सूची',
      plainExplanations: 'सरल भाषा में व्याख्या',
      recommendedActions: 'सुझाए गए कदम',
      checklistTitle: 'हस्ताक्षर / भुगतान से पहले चेकलिस्ट',
      checklistProgress: 'सत्यापित',
      downloadReport: 'रिपोर्ट डाउनलोड करें',
      printReport: 'प्रिंट करें',
      htmlReport: 'प्रिंट योग्य HTML रिपोर्ट (.html)',
      txtReport: 'सरल टेक्स्ट सारांश (.txt)',
      jsonReport: 'संरचित डेटा (.json)',
    },
    common: {
      analyze: 'विश्लेषण करें',
      reset: 'रीसेट',
      uploadFile: 'फ़ाइल अपलोड करें',
      processing: 'टेक्स्ट पढ़ा जा रहा है…',
      search: 'विश्लेषण खोजें…',
      all: 'सभी',
      loan: 'लोन',
      insurance: 'बीमा',
      cart: 'कार्ट',
      terms: 'शर्तें',
      delete: 'हटाएँ',
      clearAll: 'सभी हटाएँ',
      geminiAssisted: 'Gemini assisted',
      deterministicFormula: 'सटीक सूत्र',
      localSessionBadge: 'सत्र-आधारित · कोई स्थायी स्टोरेज नहीं',
    },
  },
  gu: {
    tagline: 'ઝીણી શરતોની પાર જુઓ.',
    disclaimer:
      'આ ટૂલ માત્ર માહિતી માટે છે અને નાણાકીય, કાનૂની કે વીમા સલાહ નથી. કોઈપણ નિર્ણય પહેલાં સંબંધિત સંસ્થા સાથે મહત્વપૂર્ણ શરતોની ખાતરી કરો.',
    sessionPrivacyShort: 'દસ્તાવેજો તમારા ડિવાઇસ પર જ રહે છે. માત્ર સ્થાનિક રીતે કાઢેલું, અંગત માહિતી છુપાવેલું ટેક્સ્ટ જ અસ્થાયી Gemini assisted તપાસ માટે મોકલાય છે.',
    nav: {
      home: 'હોમ',
      howItWorks: 'કેવી રીતે કામ કરે છે',
      features: 'સુવિધાઓ',
      about: 'પરિચય',
      getStarted: 'શરૂ કરો',
      overview: 'ઓવરવ્યૂ',
      loanAnalyzer: 'લોન વિશ્લેષક',
      insuranceAnalyzer: 'વીમા વિશ્લેષક',
      cartAnalyzer: 'કાર્ટ વિશ્લેષક',
      termsAnalyzer: 'શરતો (T&C) વિશ્લેષક',
      history: 'વિશ્લેષણ ઇતિહાસ',
      settings: 'સેટિંગ્સ',
      backToSite: 'હોમ પેજ પર જાઓ',
    },
    hero: {
      headline: 'જે ન સમજાય તેના પર સહી ન કરો.',
      subheadline:
        'છુપાયેલા ચાર્જ, જટિલ પોલિસી શરતો અને ભ્રામક વ્યાજ દરો. Loop Lens એ બધું બતાવે છે જે ઝીણા અક્ષરોમાં છુપાયેલું હોય છે.',
      primaryCta: 'હવે તપાસો',
      secondaryCta: 'સુવિધાઓ જુઓ',
      openToolLabel: 'સીધું વિશ્લેષક ખોલો:',
      previewTitle: 'એકીકૃત નાણાકીય પારદર્શિતા ઝલક',
      previewSubtitle: 'ત્રણેય મોડ્યુલના નમૂનારૂપ પરિણામો',
    },
    problem: {
      heading: 'દેખાતી કિંમત અને ખરેખર ચૂકવણીમાં તફાવત કેમ હોય છે.',
      subheading:
        'રોજિંદા નાણાકીય કરારોમાં મહત્વના ચાર્જ અને શરતો ફૂટનોટ્સ, શેડ્યૂલ અને ચેકઆઉટ વિભાગમાં છુપાયેલા હોય છે.',
      items: [
        {
          number: '01',
          title: 'લોન તેનો સાચો ખર્ચ છુપાવે છે.',
          detail:
            'પ્રોસેસિંગ ફી, GST અને જોડાયેલો વીમો હાથમાં આવતી રકમ ઘટાડે છે, જ્યારે વ્યાજ આખી મંજૂર લોન પર લાગતું રહે છે.',
          stat: '15.0% દર → 22.6% વાસ્તવિક APR',
        },
        {
          number: '02',
          title: 'વીમા પોલિસીમાં ક્લેમની કઠિન શરતો હોય છે.',
          detail:
            'રૂમ-રેન્ટ કેપ, પ્રમાણસર કપાત, ફરજિયાત કો-પે અને 48-મહિનાની રાહ અવધિ ઘણીવાર હોસ્પિટલ બિલ સમયે જ ખબર પડે છે.',
          stat: 'સંબંધિત બિલમાં 50% સુધી કાપ',
        },
        {
          number: '03',
          title: 'ઓનલાઇન કાર્ટમાં અણધારી ફી ઉમેરાય છે.',
          detail:
            'સ્મોલ-કાર્ટ ફી, હેન્ડલિંગ ચાર્જ, વરસાદ/સર્જ ફી અને દરેક ફી પર 18% GST અંતિમ બિલને નોંધપાત્ર રીતે વધારી દે છે.',
          stat: '₹420 સામાન → ₹532.10 બિલ (+26.7%)',
        },
      ],
    },
    solution: {
      heading: 'એક પારદર્શિતા એન્જિન. ચાર ગ્રાહક સાધનો.',
      subheading:
        'લોન, વીમો, ઓનલાઇન બિલ અને સામાન્ય શરતો તપાસો—દરેક ફાઇલ પહેલા તમારા બ્રાઉઝરમાં જ સુરક્ષિત ટેક્સ્ટમાં ફેરવાય છે.',
      openTool: 'ટૂલ ખોલો',
      loanTitle: 'લોન વિશ્લેષક',
      loanDesc:
        'લોનની વિગતો દાખલ કરો અથવા KFS અપલોડ કરો અને સાચો IRR-આધારિત APR, હાથમાં મળતી રકમ તથા પૂછવાના પ્રશ્નો જાણો.',
      insuranceTitle: 'વીમા પોલિસી વિશ્લેષક',
      insuranceDesc:
        'પોલિસી PDF અપલોડ કરો કે ટેક્સ્ટ પેસ્ટ કરો અને રાહ અવધિ, રૂમ-રેન્ટ કેપ, કો-પે તથા પેટા-મર્યાદાઓ મૂળ વાક્ય સાથે જુઓ.',
      cartTitle: 'ઈ-કોમર્સ કાર્ટ વિશ્લેષક',
      cartDesc:
        'સ્મોલ-કાર્ટ, હેન્ડલિંગ, ડિલિવરી, સર્જ ફી અને GST નું વિભાજન જુઓ—ચેકઆઉટ સ્ક્રીનશોટ અપલોડ સહિત.',
      termsTitle: 'નિયમો અને શરતો (T&C) વિશ્લેષક',
      termsDesc:
        'કોઈપણ PDF, સ્કેન કરાર કે સ્ક્રીનશોટ અપલોડ કરો અને ઓટો-રિન્યૂઅલ, છુપી ફી, લોક-ઇન તથા એકતરફી શરતો ઓળખો.',
    },
    howItWorks: {
      heading: 'Loop Lens કેવી રીતે કામ કરે છે',
      subheading: 'કરારથી યોગ્ય નિર્ણય સુધીના પાંચ સરળ પગલાં.',
      steps: [
        { num: '01', title: 'માહિતી દાખલ કે અપલોડ કરો', desc: 'રકમ લખો, પોલિસી ટેક્સ્ટ પેસ્ટ કરો અથવા PDF/TXT/CSV અપલોડ કરો.' },
        { num: '02', title: 'ચોક્કસ વિશ્લેષણ કરો', desc: 'IRR ગણિત, GST સૂત્ર અને પારદર્શક નિયમ લાઇબ્રેરી તરત તપાસ કરે છે.' },
        { num: '03', title: 'છુપાયેલા જોખમ અને ફી જુઓ', desc: 'હેડલાઇન વિરુદ્ધ હકીકત કાર્ડમાં સાચો APR, ક્લેમ-રિસ્ક સ્કોર અને Fee-Leak જુઓ.' },
        { num: '04', title: 'સરળ ભાષામાં સમજો', desc: 'અંગ્રેજી, હિન્દી કે ગુજરાતીમાં સરળ સમજૂતી અને હાઇલાઇટ કરેલું મૂળ વાક્ય વાંચો.' },
        { num: '05', title: 'સમજદારીપૂર્વક નિર્ણય લો', desc: 'સહી પહેલાંની ચેકલિસ્ટ ચકાસો અને સંપૂર્ણ રિપોર્ટ ડાઉનલોડ કરો.' },
      ],
    },
    trust: {
      heading: 'સ્પષ્ટતા, ચોકસાઈ અને ગોપનીયતા માટે બનાવેલ.',
      subheading: 'Loop Lens વિશે',
      aboutBody:
        'Loop Lens વિદ્યાર્થીઓ, પરિવારો, પહેલીવાર લોન લેનારાઓ અને સામાન્ય ગ્રાહકોને સ્પષ્ટ નાણાકીય સમજ આપવા માટે બનાવવામાં આવ્યું છે. દરેક આંકડો ચોક્કસ ગણિત પરથી આવે છે અને દરેક વીમા શરત મૂળ દસ્તાવેજના વાક્ય સાથે જોડાયેલી રહે છે.',
      pillars: [
        { title: 'પારદર્શક ગણતરીઓ', desc: 'લોન APR માટે ચોક્કસ IRR ગણિત, વીમા માટે દૃશ્યમાન નિયમ ભાર અને કાર્ટ માટે સ્પષ્ટ ટેક્સ વિગત.' },
        { title: 'મૂળ સ્ત્રોત સાથે જોડાયેલ', desc: 'દરેક શોધાયેલી પોલિસી શરત તમારા દસ્તાવેજના ચોક્કસ વાક્યને હાઇલાઇટ કરે છે.' },
        { title: 'ગોપનીય પ્રોસેસિંગ', desc: 'દસ્તાવેજો તમારા બ્રાઉઝર સત્રમાં જ રહે છે. બેંક લોગિન કે કાયમી અપલોડની જરૂર નથી.' },
        { title: 'સરળ સ્થાનિક ભાષા', desc: 'અંગ્રેજી, હિન્દી અને ગુજરાતી વચ્ચે સરળતાથી બદલો.' },
      ],
    },
    finalCta: {
      heading: 'સંમતિ આપતા પહેલાં પૂરી વાત સમજો.',
      sub: 'તમારી લોન ઓફર, વીમા દસ્તાવેજ અથવા ઓનલાઇન બિલ સેકન્ડોમાં તપાસો—કોઈ એકાઉન્ટ વગર.',
      button: 'Loop Lens શરૂ કરો',
    },
    dashboard: {
      welcome: 'નાણાકીય પારદર્શિતા ડેશબોર્ડ',
      subtitle: 'એક જ જગ્યાએથી લોન, વીમા શરતો અને ઓનલાઇન કાર્ટ ફી તપાસો.',
      totalAnalyses: 'કુલ વિશ્લેષણ (સત્ર)',
      highRiskFound: 'ઊંચા જોખમના ઓડિટ',
      avgAprSpread: 'સરેરાશ APR તફાવત',
      avgFeeLeak: 'સરેરાશ કાર્ટ Fee-Leak',
      quickAccess: 'વિશ્લેષકો',
      recentAnalyses: 'તાજેતરના વિશ્લેષણ',
      riskOverview: 'જોખમ વિતરણ સારાંશ',
      recentActivity: 'તાજેતરની પ્રવૃત્તિ',
      viewAll: 'ઇતિહાસ જુઓ',
      open: 'ખોલો',
    },
    results: {
      headlineVsReality: 'દેખાવ વિરુદ્ધ હકીકત',
      overallScore: 'કુલ જોખમ / ખર્ચ સ્કોર',
      whatThisMeans: 'આ સ્કોરનો અર્થ',
      formulaUsed: 'સૂત્ર',
      financialBreakdown: 'વિગતવાર વિભાજન',
      detectedRedFlags: 'શોધાયેલા રેડ ફ્લેગ',
      noRedFlags: 'દાખલ કરેલી વિગતોમાં કોઈ મોટો રેડ ફ્લેગ મળ્યો નથી.',
      highlightedSource: 'મૂળ શરતો અને ફી યાદી',
      plainExplanations: 'સરળ ભાષામાં સમજૂતી',
      recommendedActions: 'સૂચવેલા પગલાં',
      checklistTitle: 'સહી / ચુકવણી પહેલાંની ચેકલિસ્ટ',
      checklistProgress: 'ચકાસેલ',
      downloadReport: 'રિપોર્ટ ડાઉનલોડ કરો',
      printReport: 'પ્રિન્ટ કરો',
      htmlReport: 'પ્રિન્ટ યોગ્ય HTML રિપોર્ટ (.html)',
      txtReport: 'સાદો ટેક્સ્ટ સારાંશ (.txt)',
      jsonReport: 'સંરચિત ડેટા (.json)',
    },
    common: {
      analyze: 'વિશ્લેષણ કરો',
      reset: 'રીસેટ',
      uploadFile: 'ફાઇલ અપલોડ કરો',
      processing: 'ટેક્સ્ટ વંચાઈ રહ્યું છે…',
      search: 'વિશ્લેષણ શોધો…',
      all: 'બધા',
      loan: 'લોન',
      insurance: 'વીમો',
      cart: 'કાર્ટ',
      terms: 'શરતો',
      delete: 'દૂર કરો',
      clearAll: 'બધું સાફ કરો',
      geminiAssisted: 'Gemini assisted',
      deterministicFormula: 'ચોક્કસ સૂત્ર',
      localSessionBadge: 'સત્ર-આધારિત · કોઈ કાયમી સ્ટોરેજ નહીં',
    },
  },
};

export function getTranslations(language: Language): Translations {
  return TRANSLATIONS[language];
}
