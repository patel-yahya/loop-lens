import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileUp,
  Lock,
  RotateCcw,
  X,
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
  ChecklistItem,
  GeminiModuleReview,
  InsuranceAnalysisResult,
  InsuranceInput,
  Language,
  LocalDocumentReadResult,
  PiiRedactionResult,
  RecommendationItem,
  RedFlagItem,
} from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { INSURANCE_RULES, analyzeInsurancePolicy } from '../utils/insuranceEngine';
import {
  extractDocumentTextLocally,
  type DocumentReadProgress,
} from '../utils/documentParser';
import { fetchGeminiModuleReview } from '../utils/geminiClient';
import { maskPiiInText } from '../utils/piiMasker';
import { getSeverityColors } from '../utils/format';
import { exportInsuranceReport } from '../utils/reportExport';
import { AnalysisResultsShell, SeverityIndicator } from './AnalysisResultsShell';
import { GeminiReviewPanel } from './GeminiReviewPanel';
import { DocumentIngestionBanner } from './DocumentIngestionBanner';

export interface InsurancePreset {
  historyId?: string;
  input: InsuranceInput;
  geminiReview?: GeminiModuleReview | null;
}

interface InsuranceAnalyzerProps {
  language: Language;
  showFormulaDetails: boolean;
  initialPreset?: InsurancePreset | null;
  onSaveHistory: (result: InsuranceAnalysisResult) => string;
  onUpdateHistoryReview: (historyId: string, review: GeminiModuleReview) => void;
}

export function InsuranceAnalyzer({
  language,
  showFormulaDetails,
  initialPreset,
  onSaveHistory,
  onUpdateHistoryReview,
}: InsuranceAnalyzerProps) {
  const t = getTranslations(language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reviewReqRef = useRef(0);

  const [policyName, setPolicyName] = useState('');
  const [policyText, setPolicyText] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [activeRuleFilter, setActiveRuleFilter] = useState<string | null>(null);

  // On-device extraction & OCR progress
  const [ocrProgress, setOcrProgress] = useState<DocumentReadProgress | null>(null);
  const [readResult, setReadResult] = useState<LocalDocumentReadResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Active results + async Gemini assisted review
  const [activeInput, setActiveInput] = useState<InsuranceInput | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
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
      setPolicyName(initialPreset.input.policyName);
      setPolicyText(initialPreset.input.text);
      setSourceFileName(initialPreset.input.sourceFileName ?? '');
      setActiveInput(initialPreset.input);
      setActiveHistoryId(initialPreset.historyId ?? null);
      setGeminiReview(initialPreset.geminiReview ?? null);
      setGeminiLoading(false);
      setGeminiError(null);
      setFormError(null);
      setUploadError(null);
      setReadResult(null);
      setCheckedIds([]);
      setActiveRuleFilter(null);
    }
  }, [initialPreset]);

  const result = useMemo<InsuranceAnalysisResult | null>(() => {
    if (!activeInput) return null;
    return analyzeInsurancePolicy(activeInput, language);
  }, [activeInput, language]);

  const liveRedaction = useMemo<PiiRedactionResult | null>(() => {
    if (!policyText.trim()) return null;
    return maskPiiInText(policyText);
  }, [policyText]);

  const runGeminiReview = async (
    insRes: InsuranceAnalysisResult,
    histId: string | null,
    lang: Language,
  ) => {
    const reqId = ++reviewReqRef.current;
    setGeminiLoading(true);
    setGeminiError(null);

    try {
      const summaryPayload = {
        policyName: insRes.input.policyName || 'Insurance Policy',
        claimRiskScore: insRes.claimRiskScore,
        rawWeightSum: insRes.rawWeightSum,
        severity: insRes.severity,
        wordCount: insRes.wordCount,
        totalRulesChecked: insRes.totalRulesChecked,
        matchedRules: insRes.matches.map((m) => ({
          ruleId: m.ruleId,
          title: m.title.en,
          category: m.category,
          weight: m.weight,
          severity: m.severity,
          matchedTerms: m.matchedTerms,
        })),
      };

      const { review } = await fetchGeminiModuleReview({
        module: 'insurance',
        summaryPayload,
        sourceText: insRes.input.text,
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
    setReadResult(null);

    try {
      const localRes = await extractDocumentTextLocally(file, {
        onProgress: setOcrProgress,
        signal: controller.signal,
      });
      setOcrProgress(null);
      setReadResult(localRes);

      if (localRes.text.trim()) {
        setPolicyText(localRes.text);
        setSourceFileName(localRes.fileName);
        setPolicyName((prev) =>
          prev.trim()
            ? prev
            : localRes.fileName.replace(/\.(pdf|txt|png|jpe?g|webp)$/i, '').replace(/[_-]+/g, ' '),
        );
      } else if (!localRes.cancelled) {
        setUploadError('No readable text was detected locally in this file.');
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

    if (policyText.trim().length < 20) {
      setFormError('Please paste policy text or upload a policy document (at least 20 characters).');
      return;
    }

    const input: InsuranceInput = {
      policyName: policyName.trim() || 'Insurance Policy Review',
      text: policyText.trim(),
      sourceFileName: sourceFileName || undefined,
    };

    const computed = analyzeInsurancePolicy(input, language);
    setActiveInput(input);
    setCheckedIds([]);
    setActiveRuleFilter(null);
    setGeminiReview(null);
    const histId = onSaveHistory(computed);
    setActiveHistoryId(histId);

    void runGeminiReview(computed, histId, language);
  };

  const handleReset = () => {
    abortRef.current?.abort();
    reviewReqRef.current += 1;
    setPolicyName('');
    setPolicyText('');
    setSourceFileName('');
    setFormError(null);
    setUploadError(null);
    setOcrProgress(null);
    setReadResult(null);
    setActiveInput(null);
    setActiveHistoryId(null);
    setGeminiReview(null);
    setGeminiLoading(false);
    setGeminiError(null);
    setCheckedIds([]);
    setActiveRuleFilter(null);
  };

  const redFlags: RedFlagItem[] = useMemo(() => {
    if (!result) return [];
    return result.matches.map((m) => ({
      id: m.ruleId,
      title: m.title[language],
      severity: m.severity,
      metricLabel: `Weight ${m.weight}/10`,
      explanation: m.explanation[language],
      sourceRef: m.sourceText,
    }));
  }, [result, language]);

  const recommendations: RecommendationItem[] = useMemo(() => {
    if (!result) return [];
    if (result.matches.length === 0) {
      return [
        {
          id: 'ins-rec-clean',
          title: 'Confirm complete policy wording',
          detail:
            'No standard high-risk restrictions matched the snippet provided. Verify you uploaded the full Policy Wording & Schedule—not just the summary brochure.',
        },
      ];
    }
    return result.matches.map((m) => ({
      id: `rec-${m.ruleId}`,
      title: m.title[language],
      detail: m.recommendation[language],
      impact: `Weight ${m.weight}`,
    }));
  }, [result, language]);

  const checklist: ChecklistItem[] = useMemo(() => {
    if (!result) return [];
    if (result.matches.length === 0) {
      return [
        {
          id: 'chk-full',
          text: 'Have I checked the complete Policy Wordings PDF and Schedule of Benefits (not just the marketing brochure)?',
        },
        {
          id: 'chk-ped',
          text: 'Have I disclosed all existing medical conditions and prescriptions in writing?',
        },
      ];
    }
    return result.matches.map((m) => ({
      id: `chk-${m.ruleId}`,
      text: m.questionToAsk[language],
    }));
  }, [result, language]);

  // Render full policy text with inline highlight spans linked back to matched rules
  const highlightedDocumentNodes = useMemo<ReactNode>(() => {
    if (!result) return null;
    const text = result.input.text;
    const spans = activeRuleFilter
      ? result.highlightSpans.filter((s) => s.ruleId === activeRuleFilter)
      : result.highlightSpans;

    if (spans.length === 0) {
      return <span>{text}</span>;
    }

    const sorted = [...spans].sort((a, b) => a.start - b.start);
    const nodes: ReactNode[] = [];
    let cursor = 0;

    for (let i = 0; i < sorted.length; i += 1) {
      const span = sorted[i];
      const start = Math.max(cursor, span.start);
      const end = Math.min(text.length, span.end);
      if (start >= end) continue;
      if (start > cursor) {
        nodes.push(<span key={`t-${i}`}>{text.slice(cursor, start)}</span>);
      }
      const cls =
        span.severity === 'high'
          ? 'clause-mark-high'
          : span.severity === 'moderate'
            ? 'clause-mark-moderate'
            : 'clause-mark-low';
      nodes.push(
        <mark key={`m-${i}`} title={span.title} className={cls}>
          {text.slice(start, end)}
        </mark>,
      );
      cursor = end;
    }

    if (cursor < text.length) {
      nodes.push(<span key="tail">{text.slice(cursor)}</span>);
    }
    return nodes;
  }, [result, activeRuleFilter]);

  const chartData = useMemo(() => {
    if (!result) return [];
    return result.matches.map((m) => ({
      name: m.title[language].slice(0, 26),
      weight: m.weight,
      color: getSeverityColors(m.severity).hex,
    }));
  }, [result, language]);

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
            {t.solution.insuranceTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">{t.solution.insuranceDesc}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B1535] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#3675F5]" aria-hidden="true" />
            Rule Library ({INSURANCE_RULES.length})
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t.common.reset}
          </button>
        </div>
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
              Upload Policy Document or Scanned Page Photo
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              OCR runs only on low-text/scanned pages inside your browser (EN + हिं + गु). Policy IDs, names &amp; contact details are masked automatically.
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
              disabled={Boolean(ocrProgress)}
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
            setPolicyText('');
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

        <div>
          <label htmlFor="ins-name" className="block text-xs font-medium text-slate-700 mb-1.5">
            Policy Name (optional)
          </label>
          <input
            id="ins-name"
            type="text"
            value={policyName}
            onChange={(e) => setPolicyName(e.target.value)}
            placeholder="Enter policy plan name"
            className="w-full px-3.5 py-2.5 text-sm text-[#0B1535] bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3675F5]/25 focus:border-[#3675F5]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="ins-text" className="text-xs font-medium text-slate-700">
              Policy Wording / Clauses <span className="text-[#DC2626]">*</span>
            </label>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {policyText.trim()
                ? `${policyText.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words`
                : '0 words'}
            </span>
          </div>
          <textarea
            id="ins-text"
            rows={8}
            required
            value={policyText}
            onChange={(e) => setPolicyText(e.target.value)}
            placeholder="Paste insurance policy clauses here or upload a PDF / scanned page photo above…"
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
            Checks {INSURANCE_RULES.length} deterministic clause rules locally + runs text-only Gemini assisted review for paraphrased exclusions.
          </p>
          <button
            type="submit"
            disabled={Boolean(ocrProgress)}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.common.analyze}
          </button>
        </div>
      </form>

      {/* Unified Results Shell */}
      {result && (
        <AnalysisResultsShell
          language={language}
          moduleLabel={t.nav.insuranceAnalyzer}
          attributionLabel={
            geminiReview
              ? `${t.common.deterministicFormula} · ${t.common.geminiAssisted}`
              : t.common.deterministicFormula
          }
          title={result.input.policyName}
          sourceFileName={result.input.sourceFileName}
          headlineLabel="Policy Scope Scanned"
          headlineValue={`${result.wordCount.toLocaleString()} words`}
          headlineSub={`${result.sentenceCount} sentences · ${result.totalRulesChecked} rules checked`}
          realityLabel="Claim-Risk Score"
          realityValue={`${result.claimRiskScore} / 100`}
          realitySub={`${result.matches.length} restrictive ${result.matches.length === 1 ? 'clause' : 'clauses'} flagged (weight sum ${result.rawWeightSum})`}
          deltaSummary={
            result.severity === 'high'
              ? 'High Claim-Risk'
              : result.severity === 'moderate'
                ? 'Moderate Claim-Risk'
                : 'Low Claim-Risk'
          }
          scoreLabel="Weighted Claim-Risk Score (0–100)"
          scoreDisplay={`${result.claimRiskScore}/100`}
          scoreBarPercent={result.claimRiskScore}
          scoreMeaning={
            result.matches.length === 0
              ? 'None of the 12 deterministic risk rules matched this text. Review the Gemini assisted panel below for any non-standard wording.'
              : result.severity === 'high'
                ? `Detected ${result.matches.length} impactful restrictions totaling ${result.rawWeightSum} risk weight points. Out-of-pocket deductions during hospitalization could be substantial.`
                : result.severity === 'moderate'
                  ? `Detected ${result.matches.length} notable conditions totaling ${result.rawWeightSum} risk weight points. Verify limits with the insurer before buying.`
                  : `Few restrictions detected (${result.matches.length} matches, total weight ${result.rawWeightSum}).`
          }
          scoreFormula={`Claim-Risk Score = min(100, Σ matched rule weights × 2) = min(100, ${result.rawWeightSum} × 2) = ${result.claimRiskScore}`}
          showFormulaDetails={showFormulaDetails}
          severity={result.severity}
          breakdownSection={
            chartData.length === 0 ? (
              <p className="text-sm text-slate-600">
                No deterministic restriction rules matched in the pasted/uploaded wording.
              </p>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-500">
                  Individual rule weights (1–10 scale) contributing to your Claim-Risk Score:
                </p>
                <div style={{ height: Math.max(180, chartData.length * 40) }} className="w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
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
                        dataKey="name"
                        width={175}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#334155', fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(v) => [`${v} / 10`, 'Risk Weight']}
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="weight" radius={[0, 6, 6, 0]} maxBarSize={22}>
                        {chartData.map((d) => (
                          <Cell key={d.name} fill={d.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )
          }
          redFlags={redFlags}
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
            <div className="space-y-4">
              {result.matches.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveRuleFilter(null)}
                    className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                      activeRuleFilter === null
                        ? 'bg-[#0B1535] text-white border-[#0B1535]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    All highlights ({result.matches.length})
                  </button>
                  {result.matches.map((m) => (
                    <button
                      key={m.ruleId}
                      type="button"
                      onClick={() =>
                        setActiveRuleFilter((prev) => (prev === m.ruleId ? null : m.ruleId))
                      }
                      className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                        activeRuleFilter === m.ruleId
                          ? 'bg-[#3675F5] text-white border-[#3675F5]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {m.title[language]}
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-5 max-h-96 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-800 leading-relaxed">
                {highlightedDocumentNodes}
              </div>
            </div>
          }
          explanationsSection={
            result.matches.length === 0 ? (
              <p className="text-sm text-slate-600">
                Every standard rule was checked without triggering a match. Check the Gemini assisted
                section above to see whether any custom wording or paraphrased restrictions were spotted.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {result.matches.map((m) => (
                  <div key={m.ruleId} className="py-4 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-[#0B1535]">{m.title[language]}</h4>
                      <span className="text-xs text-slate-400">{m.categoryLabels[language]}</span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{m.explanation[language]}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-[#0B1535]">Claim impact: </span>
                      {m.claimImpact[language]}
                    </p>
                  </div>
                ))}
              </div>
            )
          }
          recommendations={recommendations}
          checklist={checklist}
          checkedIds={checkedIds}
          onToggleCheck={(id) =>
            setCheckedIds((prev) =>
              prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
            )
          }
          onExport={(fmt) => exportInsuranceReport(result, fmt, checkedIds, language, geminiReview)}
        />
      )}

      {/* Inspectable Rule Library Modal */}
      {rulesModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Deterministic Insurance Rule Library"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1535]/60 backdrop-blur-xs no-print"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[82vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0B1535]">
                  Deterministic Clause Rule Library ({INSURANCE_RULES.length} rules)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Score = min(100, Σ matched weights × 2) · Includes waiver/negation guards
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRulesModalOpen(false)}
                aria-label="Close rule library"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-6 py-2">
              {INSURANCE_RULES.map((rule) => (
                <div key={rule.id} className="py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityIndicator severity={rule.severity} language={language} />
                      <span className="text-sm font-semibold text-[#0B1535]">
                        {rule.title[language]}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-600">
                      Weight {rule.weight}/10
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {rule.explanation[language]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
