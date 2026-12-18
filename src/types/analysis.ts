export type Language = 'en' | 'hi' | 'gu';

export type AppRoute =
  | 'landing'
  | 'overview'
  | 'loan'
  | 'insurance'
  | 'cart'
  | 'terms'
  | 'history'
  | 'settings';

export type ModuleType = 'loan' | 'insurance' | 'cart' | 'terms';

export type Severity = 'low' | 'moderate' | 'high';

export type DecisionVerdict = 'proceed' | 'review' | 'caution';

export interface LocalizedText {
  en: string;
  hi: string;
  gu: string;
}

export interface RedFlagItem {
  id: string;
  title: string;
  severity: Severity;
  metricLabel: string;
  explanation: string;
  sourceRef?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked?: boolean;
}

export interface RecommendationItem {
  id: string;
  title: string;
  detail: string;
  impact?: string;
}

/* ---------------- On-Device OCR & PII Masking Types ---------------- */

export interface PiiCategoryCount {
  key: string;
  label: string;
  count: number;
}

export interface PiiRedactionResult {
  sanitizedText: string;
  totalMasked: number;
  counts: PiiCategoryCount[];
}

export interface LocalDocumentReadResult {
  fileName: string;
  mimeType: string;
  text: string;
  totalPages: number;
  textPagesCount: number;
  ocrPagesCount: number;
  usedOcr: boolean;
  ocrConfidence: number | null;
  lowConfidenceWarning: boolean;
  cancelled: boolean;
  ocrLanguages: 'eng+hin+guj';
  preprocessed: boolean;
}

/* ---------------- Gemini Assisted Types (Text-Only) ---------------- */

export interface GeminiEvidenceItem {
  field: string;
  value: string;
  snippet: string;
}

export interface GeminiLoanExtraction {
  label?: string | null;
  loanAmount?: number | null;
  advertisedRate?: number | null;
  durationMonths?: number | null;
  processingFeePercent?: number | null;
  processingFeeFlat?: number | null;
  gstRateOnProcessing?: number | null;
  insuranceAddon?: number | null;
  otherUpfrontDeductions?: number | null;
  monthlyEmi?: number | null;
  evidence: GeminiEvidenceItem[];
  notes: string;
}

export interface GeminiCartExtraction {
  label?: string | null;
  itemTotal?: number | null;
  smallCartFee?: number | null;
  smallCartThreshold?: number | null;
  handlingFee?: number | null;
  deliveryFee?: number | null;
  surgeFee?: number | null;
  otherFees?: number | null;
  gstAmount?: number | null;
  evidence: GeminiEvidenceItem[];
  notes: string;
}

export interface GeminiModuleReview {
  verdict: DecisionVerdict;
  verdictLabel: string;
  summary: string;
  additionalRedFlags: Array<{
    id: string;
    title: string;
    severity: Severity;
    quote?: string;
    explanation: string;
  }>;
  recommendations: Array<{
    id: string;
    title: string;
    detail: string;
  }>;
  questionsToAsk: string[];
  model: string;
  generatedAt: string;
  maskedItemsCount?: number;
}

/* ---------------- Loan Types ---------------- */

export interface LoanInput {
  label?: string;
  loanAmount: number;
  advertisedRate: number; // annual %
  durationMonths: number;
  processingFeeMode: 'percent' | 'flat';
  processingFeeValue: number; // % or flat rupee
  gstRateOnProcessing: number;
  insuranceAddon: number;
  otherUpfrontDeductions: number;
  customMonthlyEmi?: number | null; // optional override
  sourceFileName?: string;
  sourceText?: string; // extracted KFS / agreement text for Gemini review
}

export interface AmortizationRow {
  month: number;
  emi: number;
  principal: number;
  interest: number;
  balance: number;
}

export interface LoanAnalysisResult {
  input: LoanInput;
  monthlyEmi: number;
  calculatedEmi: number;
  usedCustomEmi: boolean;
  totalRepayment: number;
  totalInterest: number;
  processingFeeAmount: number;
  gstAmount: number;
  totalUpfrontDeductions: number;
  netAmountReceived: number;
  totalBorrowingCost: number; // interest + upfront deductions
  monthlyIrr: number;
  trueApr: number; // nominal annualized IRR % (i * 12 * 100)
  effectiveAnnualRate: number; // compounded EAR %
  aprSpread: number;
  impliedRateFromEmi: number;
  exposureScore: number; // 0 - 100 deterministic score
  severity: Severity;
  redFlags: RedFlagItem[];
  recommendations: RecommendationItem[];
  checklist: ChecklistItem[];
  schedule: AmortizationRow[];
  breakdownChart: Array<{ name: string; value: number; color: string }>;
  analyzedAt: string;
}

/* ---------------- Insurance Types ---------------- */

export interface InsuranceRule {
  id: string;
  category: string;
  categoryLabels: LocalizedText;
  title: LocalizedText;
  weight: number; // 1 to 10
  severity: Severity;
  patterns: string[];
  keywords: string[];
  explanation: LocalizedText;
  claimImpact: LocalizedText;
  recommendation: LocalizedText;
  questionToAsk: LocalizedText;
}

export interface MatchedClause {
  ruleId: string;
  category: string;
  categoryLabels: LocalizedText;
  title: LocalizedText;
  weight: number;
  severity: Severity;
  sourceText: string;
  matchedTerms: string[];
  sentenceIndex: number;
  charStart: number;
  charEnd: number;
  explanation: LocalizedText;
  claimImpact: LocalizedText;
  recommendation: LocalizedText;
  questionToAsk: LocalizedText;
}

export interface DocumentHighlightSpan {
  start: number;
  end: number;
  severity: Severity;
  ruleId: string;
  title: string;
}

export interface InsuranceInput {
  policyName: string;
  text: string;
  sourceFileName?: string;
}

export interface InsuranceAnalysisResult {
  input: InsuranceInput;
  claimRiskScore: number; // min(100, sum(weights) * 2)
  rawWeightSum: number;
  severity: Severity;
  totalRulesChecked: number;
  wordCount: number;
  sentenceCount: number;
  matches: MatchedClause[];
  highlightSpans: DocumentHighlightSpan[];
  analyzedAt: string;
}

/* ---------------- Cart Types ---------------- */

export interface CartInput {
  label?: string;
  itemTotal: number;
  smallCartFee: number;
  smallCartThreshold: number;
  handlingFee: number;
  deliveryFee: number;
  surgeFee: number;
  otherFees: number;
  gstAutoMode: boolean;
  gstRate: number;
  manualGstAmount: number;
  sourceFileName?: string;
  sourceText?: string; // extracted receipt / bill text for Gemini review
}

export interface CartFeeLine {
  id: string;
  key: 'smallCart' | 'handling' | 'delivery' | 'surge' | 'other' | 'gst';
  label: string;
  amount: number;
  shareOfFees: number;
  shareOfItemTotal: number;
  color: string;
  taxable: boolean;
  note: string;
}

export interface CartAnalysisResult {
  input: CartInput;
  taxableFeesSubtotal: number;
  gstOnFees: number;
  totalFees: number;
  trueLandedCost: number;
  feeLeakPercent: number;
  effectiveMultiplier: number;
  severity: Severity;
  feeLines: CartFeeLine[];
  redFlags: RedFlagItem[];
  recommendations: RecommendationItem[];
  checklist: ChecklistItem[];
  potentialSavings: number;
  analyzedAt: string;
}

/* ---------------- Terms & Conditions Types ---------------- */

export interface TermsInput {
  title: string;
  documentType: string;
  text: string;
  sourceFileName?: string;
}

export interface TermsCategoryRisk {
  category: string;
  score: number; // 1 to 10
  severity: Severity;
}

export interface TermsFlaggedClause {
  id: string;
  category: string;
  title: string;
  severity: Severity;
  weight: number;
  sourceQuote: string;
  riskyPhrase: string;
  plainExplanation: string;
  realWorldImpact: string;
}

export interface TermsAnalysisResult {
  input: TermsInput;
  detectedTitle: string;
  documentType: string;
  scopeSummary: string;
  verdict: DecisionVerdict;
  verdictLabel: string;
  exposureScore: number;
  severity: Severity;
  scoreMeaning: string;
  categoryRisks: TermsCategoryRisk[];
  flaggedClauses: TermsFlaggedClause[];
  summary: string;
  decisionGuidance: string;
  recommendations: RecommendationItem[];
  checklist: ChecklistItem[];
  extractedText: string;
  model: string;
  analyzedAt: string;
  maskedItemsCount?: number;
}

/* ---------------- History & Settings ---------------- */

export type HistoryPayload =
  | { module: 'loan'; input: LoanInput; geminiReview?: GeminiModuleReview | null }
  | { module: 'insurance'; input: InsuranceInput; geminiReview?: GeminiModuleReview | null }
  | { module: 'cart'; input: CartInput; geminiReview?: GeminiModuleReview | null }
  | { module: 'terms'; input: TermsInput; result: TermsAnalysisResult };

export interface HistoryEntry {
  id: string;
  module: ModuleType;
  title: string;
  headlineMetric: string;
  realityMetric: string;
  scoreLabel: string;
  scoreValue: number;
  severity: Severity;
  createdAt: string;
  sourceFileName?: string;
  geminiAssisted?: boolean;
  payload: HistoryPayload;
}

export interface AppSettings {
  language: Language;
  persistHistoryLocally: boolean;
  showFormulaDetails: boolean;
}
