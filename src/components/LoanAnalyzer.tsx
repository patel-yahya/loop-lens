import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileUp,
  Lock,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  GeminiEvidenceItem,
  GeminiModuleReview,
  Language,
  LoanAnalysisResult,
  LoanInput,
  LocalDocumentReadResult,
  PiiRedactionResult,
} from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { analyzeLoan, calculateMonthlyEmi, validateLoanInput } from '../utils/loanEngine';
import {
  extractDocumentTextLocally,
  extractLoanFieldsFromText,
  type DocumentReadProgress,
} from '../utils/documentParser';
import { extractLoanWithGemini, fetchGeminiModuleReview } from '../utils/geminiClient';
import { maskPiiInText } from '../utils/piiMasker';
import { formatINR, formatPercent } from '../utils/format';
import { exportLoanReport } from '../utils/reportExport';
import { AnalysisResultsShell } from './AnalysisResultsShell';
import { GeminiReviewPanel } from './GeminiReviewPanel';
import { DocumentIngestionBanner } from './DocumentIngestionBanner';

export interface LoanPreset {
  historyId?: string;
  input: LoanInput;
  geminiReview?: GeminiModuleReview | null;
}

interface LoanAnalyzerProps {
  language: Language;
  showFormulaDetails: boolean;
  initialPreset?: LoanPreset | null;
  onSaveHistory: (result: LoanAnalysisResult) => string;
  onUpdateHistoryReview: (historyId: string, review: GeminiModuleReview) => void;
}

interface LoanFormDraft {
  label: string;
  loanAmount: string;
  advertisedRate: string;
  durationMonths: string;
  processingFeeMode: 'percent' | 'flat';
  processingFeeValue: string;
  gstRateOnProcessing: string;
  insuranceAddon: string;
  otherUpfrontDeductions: string;
  customMonthlyEmi: string;
  sourceFileName: string;
  sourceText: string;
}

const EMPTY_DRAFT: LoanFormDraft = {
  label: '',
  loanAmount: '',
  advertisedRate: '',
  durationMonths: '',
  processingFeeMode: 'percent',
  processingFeeValue: '',
  gstRateOnProcessing: '',
  insuranceAddon: '',
  otherUpfrontDeductions: '',
  customMonthlyEmi: '',
  sourceFileName: '',
  sourceText: '',
};

function inputToDraft(input: LoanInput): LoanFormDraft {
  return {
    label: input.label ?? '',
    loanAmount: input.loanAmount ? String(input.loanAmount) : '',
    advertisedRate: Number.isFinite(input.advertisedRate) ? String(input.advertisedRate) : '',
    durationMonths: input.durationMonths ? String(input.durationMonths) : '',
    processingFeeMode: input.processingFeeMode,
    processingFeeValue: input.processingFeeValue ? String(input.processingFeeValue) : '',
    gstRateOnProcessing: input.gstRateOnProcessing ? String(input.gstRateOnProcessing) : '',
    insuranceAddon: input.insuranceAddon ? String(input.insuranceAddon) : '',
    otherUpfrontDeductions: input.otherUpfrontDeductions
      ? String(input.otherUpfrontDeductions)
      : '',
    customMonthlyEmi:
      input.customMonthlyEmi && input.customMonthlyEmi > 0
        ? String(input.customMonthlyEmi)
        : '',
    sourceFileName: input.sourceFileName ?? '',
    sourceText: input.sourceText ?? '',
  };
}

function parseOptionalNumber(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function LoanAnalyzer({
  language,
  showFormulaDetails,
  initialPreset,
  onSaveHistory,
  onUpdateHistoryReview,
}: LoanAnalyzerProps) {
  const t = getTranslations(language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reviewReqRef = useRef(0);

  const [draft, setDraft] = useState<LoanFormDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSourceNotes, setShowSourceNotes] = useState(false);
  const [showFullSchedule, setShowFullSchedule] = useState(false);

  // On-device upload & OCR state
  const [ocrProgress, setOcrProgress] = useState<DocumentReadProgress | null>(null);
  const [readResult, setReadResult] = useState<LocalDocumentReadResult | null>(null);
  const [geminiExtracting, setGeminiExtracting] = useState(false);
  const [geminiExtractNote, setGeminiExtractNote] = useState<string | null>(null);
  const [extractEvidence, setExtractEvidence] = useState<
    Array<GeminiEvidenceItem & { source: 'local' | 'gemini' }>
  >([]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Analysis results + async Gemini assisted review
  const [activeInput, setActiveInput] = useState<LoanInput | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [geminiReview, setGeminiReview] = useState<GeminiModuleReview | null>(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  // Clean up any running OCR on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Rehydrate from History when initialPreset changes
  useEffect(() => {
    if (initialPreset) {
      reviewReqRef.current += 1;
      setDraft(inputToDraft(initialPreset.input));
      setActiveInput(initialPreset.input);
      setActiveHistoryId(initialPreset.historyId ?? null);
      setGeminiReview(initialPreset.geminiReview ?? null);
      setGeminiLoading(false);
      setGeminiError(null);
      setFormError(null);
      setUploadError(null);
      setReadResult(null);
      setExtractEvidence([]);
      setGeminiExtractNote(null);
      setCheckedIds([]);
      setShowSourceNotes(Boolean(initialPreset.input.sourceText));
    }
  }, [initialPreset]);

  const result = useMemo<LoanAnalysisResult | null>(() => {
    if (!activeInput) return null;
    return analyzeLoan(activeInput, language);
  }, [activeInput, language]);

  // Live PII masking preview for any extracted or pasted text
  const liveRedaction = useMemo<PiiRedactionResult | null>(() => {
    if (!draft.sourceText.trim()) return null;
    return maskPiiInText(draft.sourceText);
  }, [draft.sourceText]);

  // Live preview EMI strictly when all 3 core inputs have valid numbers
  const previewEmi = useMemo(() => {
    const p = Number(draft.loanAmount);
    const r = Number(draft.advertisedRate);
    const n = Number(draft.durationMonths);
    if (
      !draft.loanAmount.trim() ||
      !draft.advertisedRate.trim() ||
      !draft.durationMonths.trim() ||
      !Number.isFinite(p) ||
      !Number.isFinite(r) ||
      !Number.isFinite(n) ||
      p <= 0 ||
      r < 0 ||
      n < 1
    ) {
      return null;
    }
    return calculateMonthlyEmi(p, r, n);
  }, [draft.loanAmount, draft.advertisedRate, draft.durationMonths]);

  const runGeminiReview = async (
    loanRes: LoanAnalysisResult,
    histId: string | null,
    lang: Language,
  ) => {
    const reqId = ++reviewReqRef.current;
    setGeminiLoading(true);
    setGeminiError(null);

    try {
      const summaryPayload = {
        label: loanRes.input.label || 'Loan Offer',
        loanAmount: loanRes.input.loanAmount,
        advertisedRatePercent: loanRes.input.advertisedRate,
        durationMonths: loanRes.input.durationMonths,
        monthlyEmi: Math.round(loanRes.monthlyEmi),
        processingFeeAmount: Math.round(loanRes.processingFeeAmount),
        gstOnProcessingFee: Math.round(loanRes.gstAmount),
        insuranceAddon: Math.round(loanRes.input.insuranceAddon),
        otherUpfrontDeductions: Math.round(loanRes.input.otherUpfrontDeductions),
        totalUpfrontDeductions: Math.round(loanRes.totalUpfrontDeductions),
        netAmountReceived: Math.round(loanRes.netAmountReceived),
        totalRepayment: Math.round(loanRes.totalRepayment),
        totalInterest: Math.round(loanRes.totalInterest),
        trueAprPercent: Number(loanRes.trueApr.toFixed(2)),
        aprSpreadPercent: Number(loanRes.aprSpread.toFixed(2)),
        effectiveAnnualRatePercent: Number(loanRes.effectiveAnnualRate.toFixed(2)),
        exposureScore: loanRes.exposureScore,
        severity: loanRes.severity,
        deterministicRedFlags: loanRes.redFlags.map((f) => ({
          title: f.title,
          severity: f.severity,
          metric: f.metricLabel,
        })),
      };

      const { review } = await fetchGeminiModuleReview({
        module: 'loan',
        summaryPayload,
        sourceText: loanRes.input.sourceText,
        language: lang,
      });

      if (reqId !== reviewReqRef.current) return;
      setGeminiReview(review);
      if (histId) {
        onUpdateHistoryReview(histId, review);
      }
    } catch (err) {
      if (reqId !== reviewReqRef.current) return;
      setGeminiError(
        err instanceof Error ? err.message : 'Could not complete Gemini assisted review.',
      );
    } finally {
      if (reqId === reviewReqRef.current) {
        setGeminiLoading(false);
      }
    }
  };

  const handleFileUpload = async (file: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setUploadError(null);
    setGeminiExtractNote(null);
    setExtractEvidence([]);
    setReadResult(null);

    try {
      const localRes = await extractDocumentTextLocally(file, {
        onProgress: setOcrProgress,
        signal: controller.signal,
      });
      setOcrProgress(null);
      setReadResult(localRes);

      if (!localRes.text.trim()) {
        if (!localRes.cancelled) {
          setUploadError('No readable text could be extracted locally from this file.');
        }
        return;
      }

      // 1. Instant local regex extraction
      const regexParsed = extractLoanFieldsFromText(localRes.text);
      const nextEvidence: Array<GeminiEvidenceItem & { source: 'local' | 'gemini' }> =
        regexParsed.foundFields.map((f) => ({ ...f, source: 'local' }));

      setDraft((prev) => {
        const updated: LoanFormDraft = {
          ...prev,
          sourceFileName: localRes.fileName,
          sourceText: localRes.text,
        };
        if (regexParsed.partial.loanAmount !== undefined) {
          updated.loanAmount = String(regexParsed.partial.loanAmount);
        }
        if (regexParsed.partial.advertisedRate !== undefined) {
          updated.advertisedRate = String(regexParsed.partial.advertisedRate);
        }
        if (regexParsed.partial.durationMonths !== undefined) {
          updated.durationMonths = String(regexParsed.partial.durationMonths);
        }
        if (regexParsed.partial.processingFeeMode) {
          updated.processingFeeMode = regexParsed.partial.processingFeeMode;
        }
        if (regexParsed.partial.processingFeeValue !== undefined) {
          updated.processingFeeValue = String(regexParsed.partial.processingFeeValue);
        }
        if (regexParsed.partial.gstRateOnProcessing !== undefined) {
          updated.gstRateOnProcessing = String(regexParsed.partial.gstRateOnProcessing);
        }
        if (regexParsed.partial.insuranceAddon !== undefined) {
          updated.insuranceAddon = String(regexParsed.partial.insuranceAddon);
        }
        if (regexParsed.partial.customMonthlyEmi !== undefined) {
          updated.customMonthlyEmi = String(regexParsed.partial.customMonthlyEmi);
          setShowAdvanced(true);
        }
        return updated;
      });
      setExtractEvidence(nextEvidence);
      setShowSourceNotes(true);

      // 2. If user cancelled mid-OCR, don't auto-send unless they have text & want to submit
      if (localRes.cancelled) return;

      // 3. Text-only Gemini structured extraction on AUTOMATICALLY MASKED plain text
      setGeminiExtracting(true);
      try {
        const { data } = await extractLoanWithGemini({
          text: localRes.text,
          language,
        });

        setDraft((prev) => {
          const updated = { ...prev };
          if (!updated.label && data.label) updated.label = data.label;
          if (!updated.loanAmount && typeof data.loanAmount === 'number' && data.loanAmount > 0) {
            updated.loanAmount = String(data.loanAmount);
          }
          if (
            !updated.advertisedRate &&
            typeof data.advertisedRate === 'number' &&
            data.advertisedRate >= 0
          ) {
            updated.advertisedRate = String(data.advertisedRate);
          }
          if (
            !updated.durationMonths &&
            typeof data.durationMonths === 'number' &&
            data.durationMonths >= 1
          ) {
            updated.durationMonths = String(Math.round(data.durationMonths));
          }
          if (!updated.processingFeeValue) {
            if (typeof data.processingFeePercent === 'number' && data.processingFeePercent >= 0) {
              updated.processingFeeMode = 'percent';
              updated.processingFeeValue = String(data.processingFeePercent);
            } else if (typeof data.processingFeeFlat === 'number' && data.processingFeeFlat >= 0) {
              updated.processingFeeMode = 'flat';
              updated.processingFeeValue = String(data.processingFeeFlat);
            }
          }
          if (
            !updated.gstRateOnProcessing &&
            typeof data.gstRateOnProcessing === 'number' &&
            data.gstRateOnProcessing >= 0
          ) {
            updated.gstRateOnProcessing = String(data.gstRateOnProcessing);
          }
          if (
            !updated.insuranceAddon &&
            typeof data.insuranceAddon === 'number' &&
            data.insuranceAddon >= 0
          ) {
            updated.insuranceAddon = String(data.insuranceAddon);
          }
          if (
            !updated.otherUpfrontDeductions &&
            typeof data.otherUpfrontDeductions === 'number' &&
            data.otherUpfrontDeductions >= 0
          ) {
            updated.otherUpfrontDeductions = String(data.otherUpfrontDeductions);
          }
          if (!updated.customMonthlyEmi && typeof data.monthlyEmi === 'number' && data.monthlyEmi > 0) {
            updated.customMonthlyEmi = String(data.monthlyEmi);
            setShowAdvanced(true);
          }
          return updated;
        });

        if (Array.isArray(data.evidence) && data.evidence.length > 0) {
          setExtractEvidence((prev) => {
            const seen = new Set(prev.map((e) => e.field.toLowerCase()));
            const merged = [...prev];
            for (const item of data.evidence) {
              if (!seen.has(item.field.toLowerCase())) {
                merged.push({ ...item, source: 'gemini' });
                seen.add(item.field.toLowerCase());
              }
            }
            return merged;
          });
        }

        setGeminiExtractNote(
          data.notes || 'Extracted explicit fields from masked plain text. Missing fields left blank.',
        );
      } catch (gemErr) {
        setUploadError(
          gemErr instanceof Error
            ? `Text extracted locally, but Gemini field helper failed: ${gemErr.message}`
            : 'Text extracted locally, but Gemini field helper failed.',
        );
      } finally {
        setGeminiExtracting(false);
      }
    } catch (err) {
      setOcrProgress(null);
      setUploadError(err instanceof Error ? err.message : 'Could not read the uploaded file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!draft.loanAmount.trim()) {
      setFormError('Please enter the sanctioned loan amount.');
      return;
    }
    if (!draft.advertisedRate.trim()) {
      setFormError('Please enter the advertised annual interest rate (%).');
      return;
    }
    if (!draft.durationMonths.trim()) {
      setFormError('Please enter the loan duration in months.');
      return;
    }

    const loanAmount = Number(draft.loanAmount);
    const advertisedRate = Number(draft.advertisedRate);
    const durationMonths = Number(draft.durationMonths);
    const processingFeeValue = parseOptionalNumber(draft.processingFeeValue);
    const gstRateOnProcessing = parseOptionalNumber(draft.gstRateOnProcessing);
    const insuranceAddon = parseOptionalNumber(draft.insuranceAddon);
    const otherUpfrontDeductions = parseOptionalNumber(draft.otherUpfrontDeductions);
    const customMonthlyEmi = draft.customMonthlyEmi.trim()
      ? Number(draft.customMonthlyEmi)
      : null;

    const payload: LoanInput = {
      label: draft.label.trim() || undefined,
      loanAmount,
      advertisedRate,
      durationMonths: Math.round(durationMonths),
      processingFeeMode: draft.processingFeeMode,
      processingFeeValue,
      gstRateOnProcessing,
      insuranceAddon,
      otherUpfrontDeductions,
      customMonthlyEmi,
      sourceFileName: draft.sourceFileName || undefined,
      sourceText: draft.sourceText.trim() || undefined,
    };

    const validationError = validateLoanInput(payload);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const computed = analyzeLoan(payload, language);
    setActiveInput(payload);
    setCheckedIds([]);
    setGeminiReview(null);
    const histId = onSaveHistory(computed);
    setActiveHistoryId(histId);

    void runGeminiReview(computed, histId, language);
  };

  const handleReset = () => {
    abortRef.current?.abort();
    reviewReqRef.current += 1;
    setDraft(EMPTY_DRAFT);
    setActiveInput(null);
    setActiveHistoryId(null);
    setFormError(null);
    setUploadError(null);
    setOcrProgress(null);
    setReadResult(null);
    setGeminiExtracting(false);
    setGeminiExtractNote(null);
    setExtractEvidence([]);
    setGeminiReview(null);
    setGeminiLoading(false);
    setGeminiError(null);
    setCheckedIds([]);
    setShowSourceNotes(false);
    setShowFullSchedule(false);
  };

  const handleToggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const rateComparisonData = result
    ? [
        {
          name: language === 'hi' ? 'दिखाई गई दर' : language === 'gu' ? 'દેખાતો દર' : 'Advertised Rate',
          rate: Number(result.input.advertisedRate.toFixed(2)),
          color: '#3675F5',
        },
        {
          name: language === 'hi' ? 'वास्तविक APR (IRR)' : language === 'gu' ? 'વાસ્તવિક APR (IRR)' : 'True APR (IRR)',
          rate: Number(result.trueApr.toFixed(2)),
          color: '#FF702E',
        },
        {
          name: language === 'hi' ? 'प्रभावी वार्षिक (EAR)' : language === 'gu' ? 'અસરકારક વાર્ષિક' : 'Effective Rate (EAR)',
          rate: Number(result.effectiveAnnualRate.toFixed(2)),
          color: '#0B1535',
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
            {t.solution.loanTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">{t.solution.loanDesc}</p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          {t.common.reset}
        </button>
      </div>

      {/* Input Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-6 no-print"
      >
        {/* Document Upload Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#0B1535]">
              Upload Key Fact Statement (KFS) or Offer Screenshot
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              Converted to text on your device (with EN + हिं + गु OCR for scans). Personal IDs are auto-masked before Gemini reads any text.
            </p>
          </div>
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={Boolean(ocrProgress) || geminiExtracting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1535] bg-[#F6F8FB] border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
              {t.common.uploadFile} (PDF / Image / TXT)
            </button>
          </div>
        </div>

        <DocumentIngestionBanner
          progress={ocrProgress}
          onCancel={() => abortRef.current?.abort()}
          readResult={readResult}
          redaction={liveRedaction}
          geminiExtracting={geminiExtracting}
          geminiNote={geminiExtractNote}
          onClear={() => {
            setReadResult(null);
            setExtractEvidence([]);
            setGeminiExtractNote(null);
            setDraft((prev) => ({ ...prev, sourceFileName: '', sourceText: '' }));
          }}
        />

        {uploadError && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#991B1B] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}

        {extractEvidence.length > 0 && (
          <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-semibold text-[#0B1535]">
              Extracted Fields ({extractEvidence.length}) — verify before analyzing
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {extractEvidence.map((item, i) => (
                <div
                  key={`${item.field}-${i}`}
                  className="text-[11px] bg-[#F6F8FB] rounded-lg px-3 py-2 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0B1535]">{item.field}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#3675F5]">
                      {item.value}
                    </span>
                  </div>
                  <p className="text-slate-500 truncate" title={item.snippet}>
                    {item.source === 'gemini' ? 'Gemini assisted · ' : 'Local regex · '}“{item.snippet}”
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Blank Form Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="md:col-span-2 lg:col-span-3">
            <label htmlFor="loan-label" className="block text-xs font-medium text-slate-700 mb-1.5">
              Loan Label (optional)
            </label>
            <input
              id="loan-label"
              type="text"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              placeholder="Enter lender or loan name"
              className="w-full px-3.5 py-2.5 text-sm text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <label htmlFor="loan-amount" className="block text-xs font-medium text-slate-700 mb-1.5">
              Sanctioned Loan Amount (₹) <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="loan-amount"
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              required
              value={draft.loanAmount}
              onChange={(e) => setDraft({ ...draft, loanAmount: e.target.value })}
              placeholder="e.g. principal amount"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <label htmlFor="loan-rate" className="block text-xs font-medium text-slate-700 mb-1.5">
              Advertised Interest Rate (% p.a.) <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="loan-rate"
              type="number"
              inputMode="decimal"
              min="0"
              max="120"
              step="any"
              required
              value={draft.advertisedRate}
              onChange={(e) => setDraft({ ...draft, advertisedRate: e.target.value })}
              placeholder="Annual % rate"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <label htmlFor="loan-duration" className="block text-xs font-medium text-slate-700 mb-1.5">
              Loan Duration (months) <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="loan-duration"
              type="number"
              inputMode="numeric"
              min="1"
              max="480"
              step="1"
              required
              value={draft.durationMonths}
              onChange={(e) => setDraft({ ...draft, durationMonths: e.target.value })}
              placeholder="Number of months"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="loan-proc" className="text-xs font-medium text-slate-700">
                Processing Fee (optional)
              </label>
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md text-[11px]">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, processingFeeMode: 'percent' })}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    draft.processingFeeMode === 'percent'
                      ? 'bg-white text-[#0B1535] shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, processingFeeMode: 'flat' })}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    draft.processingFeeMode === 'flat'
                      ? 'bg-white text-[#0B1535] shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  ₹ Flat
                </button>
              </div>
            </div>
            <input
              id="loan-proc"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={draft.processingFeeValue}
              onChange={(e) => setDraft({ ...draft, processingFeeValue: e.target.value })}
              placeholder={
                draft.processingFeeMode === 'percent'
                  ? 'Leave blank if none (%)'
                  : 'Leave blank if none (₹)'
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <label htmlFor="loan-gst" className="block text-xs font-medium text-slate-700 mb-1.5">
              GST on Processing Fee (%) (optional)
            </label>
            <input
              id="loan-gst"
              type="number"
              inputMode="decimal"
              min="0"
              max="50"
              step="any"
              value={draft.gstRateOnProcessing}
              onChange={(e) => setDraft({ ...draft, gstRateOnProcessing: e.target.value })}
              placeholder="Enter GST % if applicable"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <label htmlFor="loan-insurance" className="block text-xs font-medium text-slate-700 mb-1.5">
              Bundled Insurance Add-on (₹) (optional)
            </label>
            <input
              id="loan-insurance"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={draft.insuranceAddon}
              onChange={(e) => setDraft({ ...draft, insuranceAddon: e.target.value })}
              placeholder="Leave blank if none"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>
        </div>

        {/* Optional advanced EMI + Fine print toggle */}
        <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#0B1535] cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            {showAdvanced ? 'Hide other deductions & custom EMI' : 'Other upfront deductions / custom EMI'}
          </button>

          <button
            type="button"
            onClick={() => setShowSourceNotes((v) => !v)}
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#0B1535] cursor-pointer"
          >
            {showSourceNotes ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {draft.sourceText.trim()
              ? 'View / edit extracted agreement text'
              : 'Paste additional lender fine print (optional)'}
          </button>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="loan-other" className="block text-xs font-medium text-slate-700 mb-1.5">
                Other Upfront Deductions (₹) (optional)
              </label>
              <input
                id="loan-other"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={draft.otherUpfrontDeductions}
                onChange={(e) => setDraft({ ...draft, otherUpfrontDeductions: e.target.value })}
                placeholder="Stamp duty, documentation, etc."
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
              />
            </div>

            <div>
              <label htmlFor="loan-custom-emi" className="block text-xs font-medium text-slate-700 mb-1.5">
                Quoted Monthly EMI Override (₹) (optional)
              </label>
              <input
                id="loan-custom-emi"
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                value={draft.customMonthlyEmi}
                onChange={(e) => setDraft({ ...draft, customMonthlyEmi: e.target.value })}
                placeholder="Only if lender quotes a different EMI"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
              />
            </div>
          </div>
        )}

        {showSourceNotes && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <label htmlFor="loan-notes" className="block text-xs font-medium text-slate-700">
              Lender Fine Print / Extracted Document Text (optional — auto-masked before Gemini review)
            </label>
            <textarea
              id="loan-notes"
              rows={5}
              value={draft.sourceText}
              onChange={(e) => setDraft({ ...draft, sourceText: e.target.value })}
              placeholder="Paste prepayment lock-in terms, bounce fees, penal interest notes, or upload a KFS document above…"
              className="w-full px-3.5 py-2.5 text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#991B1B] flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            Estimated Monthly EMI:{' '}
            <span className="font-mono tabular-nums font-semibold text-[#0B1535]">
              {previewEmi !== null ? formatINR(Math.round(previewEmi)) : '—'}
            </span>
          </div>

          <button
            type="submit"
            disabled={Boolean(ocrProgress)}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.common.analyze}
          </button>
        </div>
      </form>

      {/* Unified Results View */}
      {result && (
        <AnalysisResultsShell
          language={language}
          moduleLabel={t.nav.loanAnalyzer}
          attributionLabel={
            geminiReview
              ? `${t.common.deterministicFormula} · ${t.common.geminiAssisted}`
              : t.common.deterministicFormula
          }
          title={result.input.label || `Loan Offer (${formatINR(result.input.loanAmount)})`}
          sourceFileName={result.input.sourceFileName}
          headlineLabel="Advertised Annual Rate"
          headlineValue={formatPercent(result.input.advertisedRate, 1)}
          headlineSub={`${formatINR(result.input.loanAmount)} sanctioned · ${result.input.durationMonths} months`}
          realityLabel="True APR (Monthly IRR × 12)"
          realityValue={formatPercent(result.trueApr, 2)}
          realitySub={`Net cash received: ${formatINR(Math.round(result.netAmountReceived))} · EMI ${formatINR(Math.round(result.monthlyEmi))}`}
          deltaSummary={`${result.aprSpread >= 0 ? '+' : ''}${result.aprSpread.toFixed(2)}% APR spread`}
          scoreLabel="Cost Exposure Score (0–100)"
          scoreDisplay={`${result.exposureScore}/100`}
          scoreBarPercent={result.exposureScore}
          scoreMeaning={
            result.severity === 'high'
              ? `Upfront deductions of ${formatINR(Math.round(result.totalUpfrontDeductions))} and/or EMI structure lift your effective borrowing rate by ${result.aprSpread.toFixed(2)} percentage points above the advertised rate.`
              : result.severity === 'moderate'
                ? `Fees and deductions add a noticeable +${result.aprSpread.toFixed(2)}% gap above the headline rate. Worth comparing or negotiating.`
                : `Your actual borrowing rate stays close to the advertised rate (+${result.aprSpread.toFixed(2)}% spread) with modest upfront deductions.`
          }
          scoreFormula="Solve monthly i where Σ[EMI / (1 + i)^t] = Net Disbursed (Loan − Processing − GST − Insurance − Other). Nominal APR = i × 12 × 100."
          showFormulaDetails={showFormulaDetails}
          severity={result.severity}
          breakdownSection={
            <div className="space-y-6">
              {/* 6-tile KPI grid */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Monthly EMI</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#0B1535] mt-1">
                    {formatINR(Math.round(result.monthlyEmi))}
                  </p>
                  {result.usedCustomEmi && (
                    <p className="text-[11px] text-[#B45309] mt-0.5">
                      Custom (formula: {formatINR(Math.round(result.calculatedEmi))})
                    </p>
                  )}
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Net Cash Received</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#0B1535] mt-1">
                    {formatINR(Math.round(result.netAmountReceived))}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Of {formatINR(result.input.loanAmount)} sanctioned
                  </p>
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Upfront Deductions</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#FF702E] mt-1">
                    {formatINR(Math.round(result.totalUpfrontDeductions))}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Fee + GST + insurance + other
                  </p>
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Total Interest Paid</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#0B1535] mt-1">
                    {formatINR(Math.round(result.totalInterest))}
                  </p>
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Total Repayment</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#0B1535] mt-1">
                    {formatINR(Math.round(result.totalRepayment))}
                  </p>
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Total Borrowing Cost</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-[#DC2626] mt-1">
                    {formatINR(Math.round(result.totalBorrowingCost))}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Interest + all deductions</p>
                </div>
              </div>

              {/* Rate comparison bar chart + Cost composition chart */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                <div>
                  <p className="text-xs font-semibold text-[#0B1535] mb-3">
                    Rate Comparison (% per year)
                  </p>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={rateComparisonData}
                        margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#475569', fontSize: 11 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#64748B', fontSize: 11 }}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          formatter={(val) => [`${Number(val).toFixed(2)}%`, 'Rate']}
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="rate" radius={[8, 8, 0, 0]} maxBarSize={56}>
                          {rateComparisonData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#0B1535] mb-3">
                    Outflow Composition (₹)
                  </p>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={result.breakdownChart}
                        layout="vertical"
                        margin={{ top: 8, right: 20, left: 20, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                        <XAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#64748B', fontSize: 11 }}
                          tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          width={110}
                          tick={{ fill: '#475569', fontSize: 11 }}
                        />
                        <Tooltip
                          formatter={(val) => [formatINR(Math.round(Number(val))), 'Amount']}
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={26}>
                          {result.breakdownChart.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          }
          redFlags={result.redFlags}
          geminiSection={
            <GeminiReviewPanel
              language={language}
              review={geminiReview}
              loading={geminiLoading}
              error={geminiError}
              maskedCountHint={liveRedaction?.totalMasked}
              onRetry={() => void runGeminiReview(result, activeHistoryId, language)}
            />
          }
          sourceSection={
            <div className="space-y-6">
              {/* Itemized Deduction Ledger */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4 font-medium">Component</th>
                      <th className="py-2 px-4 font-medium">Basis</th>
                      <th className="py-2 pl-4 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[#0B1535]">Sanctioned Principal</td>
                      <td className="py-2.5 px-4 text-slate-500">Contract face amount</td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#0B1535]">
                        {formatINR(result.input.loanAmount)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">Processing Fee</td>
                      <td className="py-2.5 px-4 text-slate-500 font-mono tabular-nums">
                        {result.input.processingFeeMode === 'percent'
                          ? `${result.input.processingFeeValue}% of principal`
                          : 'Flat deduction'}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#B91C1C]">
                        −{formatINR(Math.round(result.processingFeeAmount))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">GST on Processing Fee</td>
                      <td className="py-2.5 px-4 text-slate-500 font-mono tabular-nums">
                        {result.input.gstRateOnProcessing}% on processing fee
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#B91C1C]">
                        −{formatINR(Math.round(result.gstAmount))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">Bundled Insurance Add-on</td>
                      <td className="py-2.5 px-4 text-slate-500">Upfront credit shield</td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#B91C1C]">
                        −{formatINR(Math.round(result.input.insuranceAddon))}
                      </td>
                    </tr>
                    {result.input.otherUpfrontDeductions > 0 && (
                      <tr>
                        <td className="py-2.5 pr-4 text-slate-700">Other Upfront Deductions</td>
                        <td className="py-2.5 px-4 text-slate-500">Stamp duty / misc.</td>
                        <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#B91C1C]">
                          −{formatINR(Math.round(result.input.otherUpfrontDeductions))}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-[#F6F8FB] font-semibold">
                      <td className="py-3 pr-4 text-[#0B1535]">Net Disbursed in Bank Account</td>
                      <td className="py-3 px-4 text-slate-500">Actual cash available on Day 1</td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums text-[#0B1535]">
                        {formatINR(Math.round(result.netAmountReceived))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Amortization Schedule (first 6 rows or full) */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-[#0B1535]">
                    Amortization Schedule ({result.schedule.length} months)
                  </h4>
                  {result.schedule.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowFullSchedule((v) => !v)}
                      className="text-xs font-medium text-[#3675F5] hover:underline cursor-pointer"
                    >
                      {showFullSchedule
                        ? 'Show compact view'
                        : `Show all ${result.schedule.length} months`}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto max-h-80 overflow-y-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 bg-[#F9FAFC] border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 font-medium">Month</th>
                        <th className="py-2 px-3 font-medium text-right">EMI</th>
                        <th className="py-2 px-3 font-medium text-right">Principal</th>
                        <th className="py-2 px-3 font-medium text-right">Interest</th>
                        <th className="py-2 px-3 font-medium text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {(showFullSchedule ? result.schedule : result.schedule.slice(0, 6)).map(
                        (row) => (
                          <tr key={row.month}>
                            <td className="py-2 px-3 text-slate-600">{row.month}</td>
                            <td className="py-2 px-3 text-right text-[#0B1535]">
                              {formatINR(Math.round(row.emi))}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700">
                              {formatINR(Math.round(row.principal))}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600">
                              {formatINR(Math.round(row.interest))}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-500">
                              {formatINR(Math.round(row.balance))}
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          }
          explanationsSection={
            <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <p>
                Although the lender advertises{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatPercent(result.input.advertisedRate, 1)}
                </strong>{' '}
                on a{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatINR(result.input.loanAmount)}
                </strong>{' '}
                loan, deducting{' '}
                <strong className="font-mono text-[#FF702E]">
                  {formatINR(Math.round(result.totalUpfrontDeductions))}
                </strong>{' '}
                upfront means only{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatINR(Math.round(result.netAmountReceived))}
                </strong>{' '}
                reaches your bank account—while every EMI repays the full sanctioned balance.
              </p>
              <p>
                Measured against the actual cash you receive, your true nominal APR (monthly IRR × 12) is{' '}
                <strong className="font-mono text-[#FF702E]">
                  {formatPercent(result.trueApr, 2)}
                </strong>{' '}
                (compounded Effective Annual Rate:{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatPercent(result.effectiveAnnualRate, 2)}
                </strong>
                ). Over {result.input.durationMonths} months, interest plus deductions total{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatINR(Math.round(result.totalBorrowingCost))}
                </strong>
                .
              </p>
            </div>
          }
          recommendations={result.recommendations}
          checklist={result.checklist}
          checkedIds={checkedIds}
          onToggleCheck={handleToggleCheck}
          onExport={(fmt) => exportLoanReport(result, fmt, checkedIds, language, geminiReview)}
        />
      )}
    </div>
  );
}
