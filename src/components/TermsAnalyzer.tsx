import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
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
  Language,
  LocalDocumentReadResult,
  PiiRedactionResult,
  RedFlagItem,
  Severity,
  TermsAnalysisResult,
  TermsInput,
} from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import {
  extractDocumentTextLocally,
  type DocumentReadProgress,
} from '../utils/documentParser';
import { analyzeTermsWithGemini } from '../utils/geminiClient';
import { maskPiiInText } from '../utils/piiMasker';
import { getSeverityColors } from '../utils/format';
import { exportTermsReport } from '../utils/reportExport';
import { AnalysisResultsShell, SeverityIndicator } from './AnalysisResultsShell';
import { DocumentIngestionBanner } from './DocumentIngestionBanner';

export interface TermsPreset {
  input: TermsInput;
  result: TermsAnalysisResult;
}

interface TermsAnalyzerProps {
  language: Language;
  showFormulaDetails: boolean;
  initialPreset?: TermsPreset | null;
  onSaveHistory: (result: TermsAnalysisResult) => string;
}

function renderHighlightedQuote(quote: string, riskyPhrase: string, severity: Severity): ReactNode {
  if (!quote) return null;
  if (!riskyPhrase || riskyPhrase.trim().length < 2) {
    return <span>“{quote}”</span>;
  }
  const idx = quote.toLowerCase().indexOf(riskyPhrase.trim().toLowerCase());
  if (idx < 0) {
    return <span>“{quote}”</span>;
  }
  const end = idx + riskyPhrase.trim().length;
  const cls =
    severity === 'high'
      ? 'clause-mark-high'
      : severity === 'moderate'
        ? 'clause-mark-moderate'
        : 'clause-mark-low';
  return (
    <span>
      “{quote.slice(0, idx)}
      <mark className={cls}>{quote.slice(idx, end)}</mark>
      {quote.slice(end)}”
    </span>
  );
}

export function TermsAnalyzer({
  language,
  showFormulaDetails,
  initialPreset,
  onSaveHistory,
}: TermsAnalyzerProps) {
  const t = getTranslations(language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState('');
  const [termsText, setTermsText] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // On-device extraction & OCR progress
  const [ocrProgress, setOcrProgress] = useState<DocumentReadProgress | null>(null);
  const [readResult, setReadResult] = useState<LocalDocumentReadResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Analysis state
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<TermsAnalysisResult | null>(null);
  const [resultLang, setResultLang] = useState<Language>(language);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [showFullMaskedText, setShowFullMaskedText] = useState(false);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (initialPreset) {
      reqSeqRef.current += 1;
      setTitle(initialPreset.input.title);
      setDocumentType(initialPreset.input.documentType);
      setTermsText(initialPreset.input.text);
      setSourceFileName(initialPreset.input.sourceFileName ?? '');
      setResult(initialPreset.result);
      setLoading(false);
      setApiError(null);
      setFormError(null);
      setUploadError(null);
      setReadResult(null);
      setCheckedIds([]);
      setShowFullMaskedText(false);
    }
  }, [initialPreset]);

  const liveRedaction = useMemo<PiiRedactionResult | null>(() => {
    if (!termsText.trim()) return null;
    return maskPiiInText(termsText);
  }, [termsText]);

  const handleFileUpload = async (file: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setUploadError(null);
    setReadResult(null);

    try {
      const localRes = await extractDocumentTextLocally(file, {
        onProgress: setOcrProgress,
        signal: controller.signal,
      });
      setOcrProgress(null);
      setReadResult(localRes);

      if (localRes.text.trim()) {
        setTermsText(localRes.text);
        setSourceFileName(localRes.fileName);
        setTitle((prev) =>
          prev.trim()
            ? prev
            : localRes.fileName.replace(/\.(pdf|txt|png|jpe?g|webp)$/i, '').replace(/[_-]+/g, ' '),
        );
      } else if (!localRes.cancelled) {
        setUploadError('No readable text could be extracted locally from this file.');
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

  const executeAnalysis = async (input: TermsInput, targetLang: Language, saveToHistory = true) => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setApiError(null);

    try {
      const { result: audit } = await analyzeTermsWithGemini({
        input,
        language: targetLang,
      });
      if (seq !== reqSeqRef.current) return;
      setResult(audit);
      setResultLang(targetLang);
      setCheckedIds([]);
      if (saveToHistory) {
        onSaveHistory(audit);
      }
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setApiError(
        err instanceof Error ? err.message : 'Could not analyze Terms & Conditions right now.',
      );
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (termsText.trim().length < 25) {
      setFormError(
        'Please paste terms & conditions text or upload a document/image to extract text locally (at least 25 characters).',
      );
      return;
    }

    const input: TermsInput = {
      title: title.trim(),
      documentType: documentType.trim(),
      text: termsText.trim(),
      sourceFileName: sourceFileName || undefined,
    };

    void executeAnalysis(input, language, true);
  };

  const handleReset = () => {
    abortRef.current?.abort();
    reqSeqRef.current += 1;
    setTitle('');
    setDocumentType('');
    setTermsText('');
    setSourceFileName('');
    setFormError(null);
    setUploadError(null);
    setOcrProgress(null);
    setReadResult(null);
    setLoading(false);
    setApiError(null);
    setResult(null);
    setCheckedIds([]);
    setShowFullMaskedText(false);
  };

  const redFlags: RedFlagItem[] = useMemo(() => {
    if (!result) return [];
    return result.flaggedClauses.map((c) => ({
      id: c.id,
      title: c.title,
      severity: c.severity,
      metricLabel: `${c.category} · ${c.weight}/10`,
      explanation: c.plainExplanation,
      sourceRef: c.sourceQuote,
    }));
  }, [result]);

  const langLabel =
    language === 'hi' ? 'हिन्दी' : language === 'gu' ? 'ગુજરાતી' : 'English';

  const VerdictIcon =
    result?.verdict === 'caution'
      ? ShieldAlert
      : result?.verdict === 'proceed'
        ? CheckCircle2
        : AlertTriangle;

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span className="font-medium text-[#3675F5]">{t.common.geminiAssisted}</span>
            <span aria-hidden="true">·</span>
            <span>On-device OCR &amp; text-only analysis</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
            {t.solution.termsTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">{t.solution.termsDesc}</p>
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
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 no-print"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#0B1535]">
              Upload Any Agreement, Scanned PDF, or Contract Screenshot
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              Raw files never leave your browser. Low-text scanned pages run local EN + हिं + गु OCR, and personal info is auto-masked before sending plain text.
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
              disabled={Boolean(ocrProgress) || loading}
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
          onClear={() => {
            setReadResult(null);
            setSourceFileName('');
            setTermsText('');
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="terms-title" className="block text-xs font-medium text-slate-700 mb-1.5">
              Document Title (optional)
            </label>
            <input
              id="terms-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto-detected if left blank"
              className="w-full px-3.5 py-2.5 text-sm text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>

          <div>
            <label htmlFor="terms-type" className="block text-xs font-medium text-slate-700 mb-1.5">
              Document Type (optional)
            </label>
            <input
              id="terms-type"
              type="text"
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              placeholder="Auto-detect (rental, subscription, card MITC…)"
              className="w-full px-3.5 py-2.5 text-sm text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="terms-text" className="text-xs font-medium text-slate-700">
              Terms &amp; Conditions Text <span className="text-[#DC2626]">*</span>
            </label>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {termsText.trim()
                ? `${termsText.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words`
                : '0 words'}
            </span>
          </div>
          <textarea
            id="terms-text"
            rows={9}
            required
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            placeholder="Paste terms & conditions, contract text, or upload a PDF / scanned page / screenshot above…"
            className="w-full px-3.5 py-3 text-xs sm:text-sm font-mono text-slate-700 bg-white border border-slate-200 rounded-xl leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
          />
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
          <p className="text-xs text-slate-500">
            Flags auto-renewals, hidden fees, lock-ins, cancellation penalties, arbitration, liability waivers, and unilateral changes.
          </p>
          <button
            type="submit"
            disabled={Boolean(ocrProgress) || loading}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Analyzing masked text…' : t.common.analyze}
          </button>
        </div>
      </form>

      {/* Structured loading card */}
      {loading && (
        <section className="rounded-2xl bg-white border border-slate-200 p-8 space-y-4">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-[#3675F5] animate-spin shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[#0B1535]">
                Analyzing masked Terms &amp; Conditions ({t.common.geminiAssisted})…
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Only sanitized plain text was sent—checking consumer risk categories and matching verbatim quotes.
              </p>
            </div>
          </div>
          <div className="space-y-3 animate-pulse pt-2">
            <div className="h-24 bg-slate-100 rounded-xl w-full" />
            <div className="h-4 bg-slate-100 rounded w-1/3" />
            <div className="h-3 bg-slate-100 rounded w-5/6" />
          </div>
        </section>
      )}

      {/* Transparent API error banner */}
      {!loading && apiError && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 text-xs text-[#991B1B] leading-relaxed">
            <ShieldAlert className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-sm">Terms analysis could not complete</p>
              <p className="mt-1">{apiError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              void executeAnalysis(
                {
                  title: title.trim(),
                  documentType: documentType.trim(),
                  text: termsText.trim(),
                  sourceFileName: sourceFileName || undefined,
                },
                language,
                true,
              )
            }
            className="px-4 py-2 text-xs font-medium text-[#991B1B] bg-white border border-[#FECACA] hover:bg-[#FEE2E2]/50 rounded-lg cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Retry
          </button>
        </div>
      )}

      {/* Language refresh bar if user switches language after analysis */}
      {!loading && result && resultLang !== language && (
        <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1E40AF] no-print">
          <span>
            This {t.common.geminiAssisted} report was generated in another language. Refresh to read explanations in{' '}
            <strong>{langLabel}</strong>.
          </span>
          <button
            type="button"
            onClick={() => void executeAnalysis(result.input, language, false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#3675F5] hover:bg-[#2563EB] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh in {langLabel}
          </button>
        </div>
      )}

      {/* Unified Results Shell */}
      {!loading && result && (
        <AnalysisResultsShell
          language={language}
          moduleLabel={t.nav.termsAnalyzer}
          attributionLabel={
            result.maskedItemsCount && result.maskedItemsCount > 0
              ? `${t.common.geminiAssisted} · Text-only · ${result.maskedItemsCount} masked`
              : `${t.common.geminiAssisted} · Text-only`
          }
          title={result.detectedTitle}
          sourceFileName={result.input.sourceFileName}
          headlineLabel="Document Type & Scope"
          headlineValue={result.documentType}
          headlineSub={result.scopeSummary}
          realityLabel="Decision Verdict"
          realityValue={result.verdictLabel}
          realitySub={`${result.flaggedClauses.length} ${result.flaggedClauses.length === 1 ? 'clause' : 'clauses'} flagged · ${t.common.geminiAssisted}`}
          deltaSummary={`${result.flaggedClauses.length} ${result.flaggedClauses.length === 1 ? 'clause' : 'clauses'} flagged`}
          scoreLabel={`Consumer Exposure Score (0–100 · ${t.common.geminiAssisted})`}
          scoreDisplay={`${result.exposureScore}/100`}
          scoreBarPercent={result.exposureScore}
          scoreMeaning={result.scoreMeaning}
          scoreFormula="0–29 = Low risk · 30–59 = Moderate risk · 60–100 = High risk (assessed strictly on masked plain text with verbatim clause citations)."
          showFormulaDetails={showFormulaDetails}
          severity={result.severity}
          breakdownSection={
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Flagged Clauses</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B1535] mt-1">
                    {result.flaggedClauses.length}
                  </p>
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4">
                  <p className="text-xs text-slate-500">Risk Categories</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B1535] mt-1">
                    {result.categoryRisks.length}
                  </p>
                </div>
                <div className="bg-[#F6F8FB] rounded-xl p-4 col-span-2 sm:col-span-1">
                  <p className="text-xs text-slate-500">Personal Details Masked</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#15803D] mt-1">
                    {result.maskedItemsCount ?? 0}
                  </p>
                </div>
              </div>

              {result.categoryRisks.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-3">
                    Category impact weights (1–10 scale · {t.common.geminiAssisted}):
                  </p>
                  <div
                    style={{ height: Math.max(180, result.categoryRisks.length * 40) }}
                    className="w-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={result.categoryRisks}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                        <XAxis
                          type="number"
                          domain={[0, 10]}
                          allowDecimals={false}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#64748B', fontSize: 11 }}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={180}
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#334155', fontSize: 11 }}
                        />
                        <Tooltip
                          formatter={(v) => [`${v} / 10`, 'Category Weight']}
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="score" radius={[0, 6, 6, 0]} maxBarSize={22}>
                          {result.categoryRisks.map((c) => (
                            <Cell key={c.category} fill={getSeverityColors(c.severity).hex} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          }
          redFlags={redFlags}
          sourceSection={
            <div className="space-y-5">
              {result.flaggedClauses.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No restrictive verbatim quotes were flagged in the analyzed plain text.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {result.flaggedClauses.map((clause) => (
                    <div key={clause.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <SeverityIndicator severity={clause.severity} language={language} />
                          <span className="text-sm font-semibold text-[#0B1535]">
                            {clause.title}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">
                          {clause.category} · Weight {clause.weight}/10
                        </span>
                      </div>
                      <blockquote className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-4 font-mono text-xs text-slate-800 leading-relaxed">
                        {renderHighlightedQuote(
                          clause.sourceQuote,
                          clause.riskyPhrase,
                          clause.severity,
                        )}
                      </blockquote>
                    </div>
                  ))}
                </div>
              )}

              {result.extractedText && (
                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowFullMaskedText((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3675F5] hover:underline cursor-pointer"
                  >
                    {showFullMaskedText ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        Hide full masked text analyzed
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        Inspect full masked plain text analyzed
                      </>
                    )}
                  </button>
                  {showFullMaskedText && (
                    <pre className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-4 max-h-72 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-700 leading-relaxed">
                      {result.extractedText}
                    </pre>
                  )}
                </div>
              )}
            </div>
          }
          explanationsSection={
            <div className="space-y-5">
              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1535]">
                  <VerdictIcon className="w-4 h-4 text-[#FF702E] shrink-0" aria-hidden="true" />
                  <span>{result.verdictLabel}</span>
                  <span className="font-normal text-slate-400">· {t.common.geminiAssisted}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{result.summary}</p>
                {result.decisionGuidance && (
                  <p className="text-xs text-slate-600 leading-relaxed pt-1 border-t border-slate-200">
                    <span className="font-semibold text-[#0B1535]">Decision guidance: </span>
                    {result.decisionGuidance}
                  </p>
                )}
              </div>

              {result.flaggedClauses.length > 0 && (
                <div className="divide-y divide-slate-100">
                  {result.flaggedClauses.map((clause) => (
                    <div key={clause.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1">
                      <h4 className="text-sm font-semibold text-[#0B1535]">{clause.title}</h4>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {clause.plainExplanation}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className="font-semibold text-[#0B1535]">Real-world impact: </span>
                        {clause.realWorldImpact}
                      </p>
                    </div>
                  ))}
                </div>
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
          onExport={(fmt) => exportTermsReport(result, fmt, checkedIds, language)}
        />
      )}
    </div>
  );
}
