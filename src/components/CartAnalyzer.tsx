import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FileUp,
  Lock,
  RotateCcw,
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
  CartAnalysisResult,
  CartInput,
  GeminiModuleReview,
  Language,
  LocalDocumentReadResult,
  PiiRedactionResult,
} from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { analyzeCart, validateCartInput } from '../utils/cartEngine';
import {
  extractDocumentTextLocally,
  parseCartTextOrCsv,
  SUPPORTED_DOC_ACCEPT,
  type DocumentReadProgress,
} from '../utils/documentParser';
import { extractCartWithGemini, fetchGeminiModuleReview } from '../utils/geminiClient';
import { maskPiiInText } from '../utils/piiMasker';
import { formatINR, formatPercent } from '../utils/format';
import { exportCartReport } from '../utils/reportExport';
import { AnalysisResultsShell } from './AnalysisResultsShell';
import { GeminiReviewPanel } from './GeminiReviewPanel';
import { DocumentIngestionBanner } from './DocumentIngestionBanner';

export interface CartPreset {
  historyId?: string;
  input: CartInput;
  geminiReview?: GeminiModuleReview | null;
}

interface CartAnalyzerProps {
  language: Language;
  showFormulaDetails: boolean;
  initialPreset?: CartPreset | null;
  onSaveHistory: (result: CartAnalysisResult) => string;
  onUpdateHistoryReview: (historyId: string, review: GeminiModuleReview) => void;
}

interface CartFormDraft {
  label: string;
  itemTotal: string;
  smallCartFee: string;
  smallCartThreshold: string;
  handlingFee: string;
  deliveryFee: string;
  surgeFee: string;
  otherFees: string;
  gstAutoMode: boolean;
  gstRate: string;
  manualGstAmount: string;
  sourceFileName: string;
  sourceText: string;
}

const EMPTY_DRAFT: CartFormDraft = {
  label: '',
  itemTotal: '',
  smallCartFee: '',
  smallCartThreshold: '',
  handlingFee: '',
  deliveryFee: '',
  surgeFee: '',
  otherFees: '',
  gstAutoMode: true,
  gstRate: '',
  manualGstAmount: '',
  sourceFileName: '',
  sourceText: '',
};

function inputToDraft(input: CartInput): CartFormDraft {
  return {
    label: input.label ?? '',
    itemTotal: input.itemTotal ? String(input.itemTotal) : '',
    smallCartFee: input.smallCartFee ? String(input.smallCartFee) : '',
    smallCartThreshold: input.smallCartThreshold ? String(input.smallCartThreshold) : '',
    handlingFee: input.handlingFee ? String(input.handlingFee) : '',
    deliveryFee: input.deliveryFee ? String(input.deliveryFee) : '',
    surgeFee: input.surgeFee ? String(input.surgeFee) : '',
    otherFees: input.otherFees ? String(input.otherFees) : '',
    gstAutoMode: input.gstAutoMode,
    gstRate: input.gstRate ? String(input.gstRate) : '',
    manualGstAmount: input.manualGstAmount ? String(input.manualGstAmount) : '',
    sourceFileName: input.sourceFileName ?? '',
    sourceText: input.sourceText ?? '',
  };
}

function parseOptional(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function CartAnalyzer({
  language,
  showFormulaDetails,
  initialPreset,
  onSaveHistory,
  onUpdateHistoryReview,
}: CartAnalyzerProps) {
  const t = getTranslations(language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reviewReqRef = useRef(0);

  const [inputMode, setInputMode] = useState<'manual' | 'upload' | 'paste'>('manual');
  const [draft, setDraft] = useState<CartFormDraft>(EMPTY_DRAFT);
  const [pasteBuffer, setPasteBuffer] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // On-device extraction & OCR state
  const [ocrProgress, setOcrProgress] = useState<DocumentReadProgress | null>(null);
  const [readResult, setReadResult] = useState<LocalDocumentReadResult | null>(null);
  const [geminiExtracting, setGeminiExtracting] = useState(false);
  const [geminiExtractNote, setGeminiExtractNote] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Results + What-If Simulator + async Gemini assisted review
  const [activeInput, setActiveInput] = useState<CartInput | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [waivedKeys, setWaivedKeys] = useState<
    Array<'smallCart' | 'handling' | 'delivery' | 'surge' | 'other'>
  >([]);
  const [geminiReview, setGeminiReview] = useState<GeminiModuleReview | null>(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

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
      setGeminiExtractNote(null);
      setCheckedIds([]);
      setWaivedKeys([]);
    }
  }, [initialPreset]);

  const result = useMemo<CartAnalysisResult | null>(() => {
    if (!activeInput) return null;
    return analyzeCart(activeInput, language);
  }, [activeInput, language]);

  const liveRedaction = useMemo<PiiRedactionResult | null>(() => {
    const raw = draft.sourceText || pasteBuffer;
    if (!raw.trim()) return null;
    return maskPiiInText(raw);
  }, [draft.sourceText, pasteBuffer]);

  // Live preview strictly displays "—" until itemTotal is a positive number
  const livePreview = useMemo(() => {
    if (!draft.itemTotal.trim()) return null;
    const item = Number(draft.itemTotal);
    if (!Number.isFinite(item) || item <= 0) return null;
    const fees =
      (parseOptional(draft.smallCartFee) || 0) +
      (parseOptional(draft.handlingFee) || 0) +
      (parseOptional(draft.deliveryFee) || 0) +
      (parseOptional(draft.surgeFee) || 0) +
      (parseOptional(draft.otherFees) || 0);
    const gst = draft.gstAutoMode
      ? (fees * (parseOptional(draft.gstRate) || 0)) / 100
      : parseOptional(draft.manualGstAmount) || 0;
    const totalFees = fees + gst;
    return {
      totalFees,
      finalPayable: item + totalFees,
      leakPercent: (totalFees / item) * 100,
    };
  }, [draft]);

  // What-If Savings Simulator calculation
  const simulated = useMemo(() => {
    if (!result) return null;
    const isWaived = (k: 'smallCart' | 'handling' | 'delivery' | 'surge' | 'other') =>
      waivedKeys.includes(k);
    const sub =
      (isWaived('smallCart') ? 0 : result.input.smallCartFee) +
      (isWaived('handling') ? 0 : result.input.handlingFee) +
      (isWaived('delivery') ? 0 : result.input.deliveryFee) +
      (isWaived('surge') ? 0 : result.input.surgeFee) +
      (isWaived('other') ? 0 : result.input.otherFees);
    const gst = result.input.gstAutoMode
      ? (sub * result.input.gstRate) / 100
      : result.taxableFeesSubtotal > 0
        ? (sub / result.taxableFeesSubtotal) * result.gstOnFees
        : result.gstOnFees;
    const newTotalFees = sub + gst;
    const newPayable = result.input.itemTotal + newTotalFees;
    const saved = Math.max(0, result.trueLandedCost - newPayable);
    const newLeak = result.input.itemTotal > 0 ? (newTotalFees / result.input.itemTotal) * 100 : 0;
    return { newPayable, saved, newLeak };
  }, [result, waivedKeys]);

  const applyParsedBillText = async (
    rawText: string,
    fileName?: string,
    forceGeminiHelper = false,
  ) => {
    const localParsed = parseCartTextOrCsv(rawText);

    setDraft((prev) => {
      const next: CartFormDraft = {
        ...prev,
        sourceFileName: fileName ?? prev.sourceFileName,
        sourceText: rawText,
      };
      if (localParsed.partial.itemTotal !== undefined) {
        next.itemTotal = String(localParsed.partial.itemTotal);
      }
      if (localParsed.partial.smallCartFee !== undefined) {
        next.smallCartFee = String(localParsed.partial.smallCartFee);
      }
      if (localParsed.partial.handlingFee !== undefined) {
        next.handlingFee = String(localParsed.partial.handlingFee);
      }
      if (localParsed.partial.deliveryFee !== undefined) {
        next.deliveryFee = String(localParsed.partial.deliveryFee);
      }
      if (localParsed.partial.surgeFee !== undefined) {
        next.surgeFee = String(localParsed.partial.surgeFee);
      }
      if (localParsed.partial.otherFees !== undefined) {
        next.otherFees = String(localParsed.partial.otherFees);
      }
      if (localParsed.partial.manualGstAmount !== undefined) {
        next.gstAutoMode = false;
        next.manualGstAmount = String(localParsed.partial.manualGstAmount);
      }
      return next;
    });

    // Run text-only Gemini helper on masked text whenever requested or local parser found sparse matches
    const shouldCallGemini =
      forceGeminiHelper ||
      localParsed.matchedRows.length < 2 ||
      localParsed.partial.itemTotal === undefined;

    if (shouldCallGemini) {
      setGeminiExtracting(true);
      try {
        const { data } = await extractCartWithGemini({ text: rawText, language });
        setDraft((prev) => {
          const next = { ...prev };
          if (!next.label && data.label) next.label = data.label;
          if (!next.itemTotal && typeof data.itemTotal === 'number' && data.itemTotal > 0) {
            next.itemTotal = String(data.itemTotal);
          }
          if (!next.smallCartFee && typeof data.smallCartFee === 'number' && data.smallCartFee >= 0) {
            next.smallCartFee = String(data.smallCartFee);
          }
          if (
            !next.smallCartThreshold &&
            typeof data.smallCartThreshold === 'number' &&
            data.smallCartThreshold > 0
          ) {
            next.smallCartThreshold = String(data.smallCartThreshold);
          }
          if (!next.handlingFee && typeof data.handlingFee === 'number' && data.handlingFee >= 0) {
            next.handlingFee = String(data.handlingFee);
          }
          if (!next.deliveryFee && typeof data.deliveryFee === 'number' && data.deliveryFee >= 0) {
            next.deliveryFee = String(data.deliveryFee);
          }
          if (!next.surgeFee && typeof data.surgeFee === 'number' && data.surgeFee >= 0) {
            next.surgeFee = String(data.surgeFee);
          }
          if (!next.otherFees && typeof data.otherFees === 'number' && data.otherFees >= 0) {
            next.otherFees = String(data.otherFees);
          }
          if (
            !next.manualGstAmount &&
            !next.gstRate &&
            typeof data.gstAmount === 'number' &&
            data.gstAmount > 0
          ) {
            next.gstAutoMode = false;
            next.manualGstAmount = String(data.gstAmount);
          }
          return next;
        });
        setGeminiExtractNote(
          data.notes || 'Mapped explicit receipt lines from masked plain text.',
        );
      } catch (err) {
        setUploadError(
          err instanceof Error
            ? `Text extracted locally, but Gemini line-item helper failed: ${err.message}`
            : 'Text extracted locally, but Gemini line-item helper failed.',
        );
      } finally {
        setGeminiExtracting(false);
      }
    } else {
      setGeminiExtractNote(null);
    }

    setInputMode('manual');
  };

  const handleFileUpload = async (file: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setUploadError(null);
    setReadResult(null);
    setGeminiExtractNote(null);

    try {
      const localRes = await extractDocumentTextLocally(file, {
        onProgress: setOcrProgress,
        signal: controller.signal,
      });
      setOcrProgress(null);
      setReadResult(localRes);

      if (!localRes.text.trim()) {
        if (!localRes.cancelled) {
          setUploadError('No readable text found locally in the uploaded file.');
        }
        return;
      }

      if (localRes.cancelled) {
        setDraft((prev) => ({
          ...prev,
          sourceFileName: localRes.fileName,
          sourceText: localRes.text,
        }));
        return;
      }

      await applyParsedBillText(localRes.text, localRes.fileName, localRes.usedOcr);
    } catch (err) {
      setOcrProgress(null);
      setUploadError(err instanceof Error ? err.message : 'Could not read the uploaded file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const runGeminiReview = async (
    cartRes: CartAnalysisResult,
    histId: string | null,
    lang: Language,
  ) => {
    const reqId = ++reviewReqRef.current;
    setGeminiLoading(true);
    setGeminiError(null);

    try {
      const summaryPayload = {
        label: cartRes.input.label || 'Checkout Cart',
        itemTotal: cartRes.input.itemTotal,
        taxableFeesSubtotal: cartRes.taxableFeesSubtotal,
        gstOnFees: cartRes.gstOnFees,
        totalFees: cartRes.totalFees,
        trueLandedCost: cartRes.trueLandedCost,
        feeLeakPercent: Number(cartRes.feeLeakPercent.toFixed(2)),
        severity: cartRes.severity,
        smallCartThreshold: cartRes.input.smallCartThreshold || null,
        feeLines: cartRes.feeLines
          .filter((l) => l.amount > 0)
          .map((l) => ({ label: l.label, amount: l.amount })),
      };

      const { review } = await fetchGeminiModuleReview({
        module: 'cart',
        summaryPayload,
        sourceText: cartRes.input.sourceText,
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!draft.itemTotal.trim()) {
      setFormError('Please enter the item subtotal (₹) before analyzing.');
      return;
    }

    const input: CartInput = {
      label: draft.label.trim() || undefined,
      itemTotal: Number(draft.itemTotal),
      smallCartFee: parseOptional(draft.smallCartFee),
      smallCartThreshold: parseOptional(draft.smallCartThreshold),
      handlingFee: parseOptional(draft.handlingFee),
      deliveryFee: parseOptional(draft.deliveryFee),
      surgeFee: parseOptional(draft.surgeFee),
      otherFees: parseOptional(draft.otherFees),
      gstAutoMode: draft.gstAutoMode,
      gstRate: parseOptional(draft.gstRate),
      manualGstAmount: parseOptional(draft.manualGstAmount),
      sourceFileName: draft.sourceFileName || undefined,
      sourceText: draft.sourceText.trim() || undefined,
    };

    const validationError = validateCartInput(input);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const computed = analyzeCart(input, language);
    setActiveInput(input);
    setCheckedIds([]);
    setWaivedKeys([]);
    setGeminiReview(null);
    const histId = onSaveHistory(computed);
    setActiveHistoryId(histId);

    void runGeminiReview(computed, histId, language);
  };

  const handleReset = () => {
    abortRef.current?.abort();
    reviewReqRef.current += 1;
    setDraft(EMPTY_DRAFT);
    setPasteBuffer('');
    setFormError(null);
    setUploadError(null);
    setOcrProgress(null);
    setReadResult(null);
    setGeminiExtracting(false);
    setGeminiExtractNote(null);
    setActiveInput(null);
    setActiveHistoryId(null);
    setGeminiReview(null);
    setGeminiLoading(false);
    setGeminiError(null);
    setCheckedIds([]);
    setWaivedKeys([]);
  };

  const activeFeeLines = result ? result.feeLines.filter((l) => l.amount > 0) : [];

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
            {t.solution.cartTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">{t.solution.cartDesc}</p>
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
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-6 no-print">
        {/* Segmented input mode tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'manual', label: 'Manual Entry' },
                { id: 'upload', label: 'Upload File / Screenshot' },
                { id: 'paste', label: 'Paste Bill Text' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInputMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  inputMode === tab.id
                    ? 'bg-white text-[#0B1535] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1535]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
            On-device OCR · Zero raw screenshots uploaded
          </span>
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

        {inputMode === 'upload' && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-[#F6F8FB] p-8 text-center space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_DOC_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />
            <FileUp className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#0B1535]">
                Drop or select a checkout screenshot, PDF invoice, CSV, or TXT file
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                PNG, JPEG, WEBP, PDF, CSV, or TXT (max 10 MB). Screenshots and scanned invoices are
                read locally with EN + हिं + गु OCR; delivery addresses, phones, and order IDs are masked automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={Boolean(ocrProgress) || geminiExtracting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {t.common.uploadFile}
            </button>
          </div>
        )}

        {inputMode === 'paste' && (
          <div className="space-y-3">
            <label htmlFor="cart-paste" className="block text-xs font-medium text-slate-700">
              Paste checkout lines or CSV rows (one charge per line)
            </label>
            <textarea
              id="cart-paste"
              rows={7}
              value={pasteBuffer}
              onChange={(e) => setPasteBuffer(e.target.value)}
              placeholder={'label, amount\nLabel: Amount'}
              className="w-full px-3.5 py-3 text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!pasteBuffer.trim() || geminiExtracting}
                onClick={() => void applyParsedBillText(pasteBuffer, undefined, false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Parse Lines into Form
              </button>
              <button
                type="button"
                disabled={!pasteBuffer.trim() || geminiExtracting}
                onClick={() => void applyParsedBillText(pasteBuffer, undefined, true)}
                className="px-4 py-2 text-xs font-medium text-[#3675F5] bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Parse with Gemini (masked text)
              </button>
            </div>
          </div>
        )}

        {inputMode === 'manual' && (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <div className="md:col-span-2 lg:col-span-2">
                <label htmlFor="cart-label" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Store / Order Label (optional)
                </label>
                <input
                  id="cart-label"
                  type="text"
                  value={draft.label}
                  onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                  placeholder="Enter app or store name"
                  className="w-full px-3.5 py-2.5 text-sm text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <label htmlFor="cart-item" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Item Subtotal (₹) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="cart-item"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="any"
                  required
                  value={draft.itemTotal}
                  onChange={(e) => setDraft({ ...draft, itemTotal: e.target.value })}
                  placeholder="Basket value before fees"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <label htmlFor="cart-small" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Small-Cart Fee (₹) (optional)
                </label>
                <input
                  id="cart-small"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draft.smallCartFee}
                  onChange={(e) => setDraft({ ...draft, smallCartFee: e.target.value })}
                  placeholder="Leave blank if none"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <label htmlFor="cart-handling" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Handling / Platform Fee (₹) (optional)
                </label>
                <input
                  id="cart-handling"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draft.handlingFee}
                  onChange={(e) => setDraft({ ...draft, handlingFee: e.target.value })}
                  placeholder="Leave blank if none"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <label htmlFor="cart-delivery" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Delivery / Shipping Fee (₹) (optional)
                </label>
                <input
                  id="cart-delivery"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draft.deliveryFee}
                  onChange={(e) => setDraft({ ...draft, deliveryFee: e.target.value })}
                  placeholder="Leave blank if none"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <label htmlFor="cart-surge" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Surge / Rain / Peak Fee (₹) (optional)
                </label>
                <input
                  id="cart-surge"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draft.surgeFee}
                  onChange={(e) => setDraft({ ...draft, surgeFee: e.target.value })}
                  placeholder="Leave blank if none"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <label htmlFor="cart-other" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Other Charges (packaging / COD) (₹)
                </label>
                <input
                  id="cart-other"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draft.otherFees}
                  onChange={(e) => setDraft({ ...draft, otherFees: e.target.value })}
                  placeholder="Leave blank if none"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="cart-gst" className="text-xs font-medium text-slate-700">
                    GST on Fees (optional)
                  </label>
                  <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, gstAutoMode: true })}
                      className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                        draft.gstAutoMode
                          ? 'bg-white text-[#0B1535] shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Auto %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, gstAutoMode: false })}
                      className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                        !draft.gstAutoMode
                          ? 'bg-white text-[#0B1535] shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Manual ₹
                    </button>
                  </div>
                </div>
                {draft.gstAutoMode ? (
                  <input
                    id="cart-gst"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="50"
                    step="any"
                    value={draft.gstRate}
                    onChange={(e) => setDraft({ ...draft, gstRate: e.target.value })}
                    placeholder="Enter GST % if applicable"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                  />
                ) : (
                  <input
                    id="cart-gst"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={draft.manualGstAmount}
                    onChange={(e) => setDraft({ ...draft, manualGstAmount: e.target.value })}
                    placeholder="Enter GST amount (₹)"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                  />
                )}
              </div>

              <div>
                <label htmlFor="cart-threshold" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Free-Delivery / Min-Cart Threshold (₹)
                </label>
                <input
                  id="cart-threshold"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draft.smallCartThreshold}
                  onChange={(e) => setDraft({ ...draft, smallCartThreshold: e.target.value })}
                  placeholder="Optional waiver threshold"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
                />
              </div>
            </div>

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
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                <span>
                  Total Fees:{' '}
                  <strong className="font-mono tabular-nums text-[#0B1535]">
                    {livePreview ? formatINR(livePreview.totalFees, 2) : '—'}
                  </strong>
                </span>
                <span>
                  Payable:{' '}
                  <strong className="font-mono tabular-nums text-[#0B1535]">
                    {livePreview ? formatINR(livePreview.finalPayable, 2) : '—'}
                  </strong>
                </span>
                <span>
                  Fee-Leak:{' '}
                  <strong className="font-mono tabular-nums text-[#FF702E]">
                    {livePreview ? `${livePreview.leakPercent.toFixed(1)}%` : '—'}
                  </strong>
                </span>
              </div>

              <button
                type="submit"
                disabled={Boolean(ocrProgress) || geminiExtracting}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.common.analyze}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Unified Results View */}
      {result && (
        <AnalysisResultsShell
          language={language}
          moduleLabel={t.nav.cartAnalyzer}
          attributionLabel={
            geminiReview
              ? `${t.common.deterministicFormula} · ${t.common.geminiAssisted}`
              : t.common.deterministicFormula
          }
          title={result.input.label || `Order (${formatINR(result.input.itemTotal, 2)})`}
          sourceFileName={result.input.sourceFileName}
          headlineLabel="Item Subtotal"
          headlineValue={formatINR(result.input.itemTotal, 2)}
          headlineSub="Listed cart value before checkout extras"
          realityLabel="True Landed Cost"
          realityValue={formatINR(result.trueLandedCost, 2)}
          realitySub={`+${formatINR(result.totalFees, 2)} added fees & GST (${result.effectiveMultiplier.toFixed(2)}×)`}
          deltaSummary={`+${result.feeLeakPercent.toFixed(2)}% Fee-Leak`}
          scoreLabel="Fee-Leak Percentage (extra fees ÷ item total)"
          scoreDisplay={formatPercent(result.feeLeakPercent, 2)}
          scoreBarPercent={Math.min(100, result.feeLeakPercent * 2.5)}
          scoreMeaning={
            result.severity === 'high'
              ? `Checkout fees add ${formatPercent(result.feeLeakPercent, 2)} (${formatINR(result.totalFees, 2)}) on top of your items—nearly ${Math.round(result.feeLeakPercent)} paise extra per rupee spent.`
              : result.severity === 'moderate'
                ? `Extra fees inflate your order by ${formatPercent(result.feeLeakPercent, 2)} (${formatINR(result.totalFees, 2)}). Use the What-If simulator below to test waivers.`
                : `Your extra fees (${formatPercent(result.feeLeakPercent, 2)}) are relatively modest compared to the basket subtotal.`
          }
          scoreFormula={`Fee-Leak % = ((Taxable Fees ${formatINR(result.taxableFeesSubtotal, 2)} + GST ${formatINR(result.gstOnFees, 2)}) ÷ Item Total ${formatINR(result.input.itemTotal, 2)}) × 100 = ${result.feeLeakPercent.toFixed(2)}%`}
          showFormulaDetails={showFormulaDetails}
          severity={result.severity}
          breakdownSection={
            <div className="space-y-6">
              {activeFeeLines.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No extra fees were entered—your landed cost equals the item subtotal.
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={activeFeeLines.map((l) => ({
                        name: l.label,
                        amount: l.amount,
                        color: l.color,
                      }))}
                      margin={{ top: 8, right: 16, left: -10, bottom: 0 }}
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
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        formatter={(v) => [formatINR(Number(v), 2), 'Charge']}
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={52}>
                        {activeFeeLines.map((l) => (
                          <Cell key={l.id} fill={l.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Interactive What-If Savings Simulator */}
              {result.taxableFeesSubtotal > 0 && simulated && (
                <div className="pt-5 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#0B1535]">
                        What-If Savings Simulator
                      </h4>
                      <p className="text-xs text-slate-500">
                        Toggle charges you can avoid (e.g. waiting out surge or bundling items) to see compounding GST savings.
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono tabular-nums text-sm font-semibold text-[#15803D]">
                        Save {formatINR(simulated.saved, 2)}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-slate-500">
                        New total: {formatINR(simulated.newPayable, 2)} ({simulated.newLeak.toFixed(1)}% leak)
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {result.feeLines
                      .filter((l) => l.key !== 'gst' && l.amount > 0)
                      .map((line) => {
                        const key = line.key as
                          | 'smallCart'
                          | 'handling'
                          | 'delivery'
                          | 'surge'
                          | 'other';
                        const active = waivedKeys.includes(key);
                        return (
                          <button
                            key={line.id}
                            type="button"
                            onClick={() =>
                              setWaivedKeys((prev) =>
                                prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                            Waive {line.label} ({formatINR(line.amount, 2)})
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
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
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Line Item</th>
                    <th className="py-2 px-4 font-medium">Description</th>
                    <th className="py-2 px-4 font-medium text-right">% of Item Total</th>
                    <th className="py-2 pl-4 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#0B1535]">Item Subtotal</td>
                    <td className="py-2.5 px-4 text-slate-500">Base basket value</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                      100.0%
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#0B1535]">
                      {formatINR(result.input.itemTotal, 2)}
                    </td>
                  </tr>
                  {activeFeeLines.map((line) => (
                    <tr key={line.id}>
                      <td className="py-2.5 pr-4 text-slate-800 font-medium">{line.label}</td>
                      <td className="py-2.5 px-4 text-slate-500">{line.note}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        +{line.shareOfItemTotal.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#FF702E]">
                        +{formatINR(line.amount, 2)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#F6F8FB] font-semibold text-sm">
                    <td className="py-3 pr-4 text-[#0B1535]">True Landed Cost</td>
                    <td className="py-3 px-4 text-xs font-normal text-slate-500">
                      Total fees: {formatINR(result.totalFees, 2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#FF702E]">
                      +{result.feeLeakPercent.toFixed(2)}%
                    </td>
                    <td className="py-3 pl-4 text-right font-mono tabular-nums text-[#0B1535]">
                      {formatINR(result.trueLandedCost, 2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          }
          explanationsSection={
            <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <p>
                Your listed basket costs{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatINR(result.input.itemTotal, 2)}
                </strong>
                , but{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatINR(result.taxableFeesSubtotal, 2)}
                </strong>{' '}
                in checkout charges plus{' '}
                <strong className="font-mono text-[#0B1535]">
                  {formatINR(result.gstOnFees, 2)}
                </strong>{' '}
                in GST on those fees raise your final bill to{' '}
                <strong className="font-mono text-[#FF702E]">
                  {formatINR(result.trueLandedCost, 2)}
                </strong>
                .
              </p>
              {result.input.smallCartThreshold > result.input.itemTotal &&
                result.input.smallCartFee > 0 && (
                  <p>
                    You are{' '}
                    <strong className="font-mono text-[#0B1535]">
                      {formatINR(result.input.smallCartThreshold - result.input.itemTotal, 2)}
                    </strong>{' '}
                    short of the{' '}
                    <strong className="font-mono text-[#0B1535]">
                      {formatINR(result.input.smallCartThreshold, 2)}
                    </strong>{' '}
                    threshold—adding a needed staple removes the{' '}
                    {formatINR(result.input.smallCartFee, 2)} small-cart penalty and its GST.
                  </p>
                )}
            </div>
          }
          recommendations={result.recommendations}
          checklist={result.checklist}
          checkedIds={checkedIds}
          onToggleCheck={(id) =>
            setCheckedIds((prev) =>
              prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
            )
          }
          onExport={(fmt) => exportCartReport(result, fmt, checkedIds, language, geminiReview)}
        />
      )}
    </div>
  );
}
