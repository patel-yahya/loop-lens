import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Info,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import type {
  ChecklistItem,
  Language,
  RecommendationItem,
  RedFlagItem,
  Severity,
} from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { getSeverityColors, getSeverityLabel } from '../utils/format';

interface AnalysisResultsShellProps {
  language: Language;
  moduleLabel: string;
  attributionLabel?: string;
  title: string;
  sourceFileName?: string;
  headlineLabel: string;
  headlineValue: string;
  headlineSub: string;
  realityLabel: string;
  realityValue: string;
  realitySub: string;
  deltaSummary: string;
  scoreLabel: string;
  scoreDisplay: string;
  scoreBarPercent: number;
  scoreMeaning: string;
  scoreFormula?: string;
  showFormulaDetails?: boolean;
  severity: Severity;
  breakdownSection: ReactNode;
  redFlags: RedFlagItem[];
  geminiSection?: ReactNode;
  sourceSection: ReactNode;
  explanationsSection: ReactNode;
  recommendations: RecommendationItem[];
  checklist: ChecklistItem[];
  checkedIds: string[];
  onToggleCheck: (id: string) => void;
  onExport: (format: 'html' | 'txt' | 'json') => void;
}

export function SeverityIndicator({
  severity,
  language,
  size = 'sm',
}: {
  severity: Severity;
  language: Language;
  size?: 'sm' | 'md';
}) {
  const colors = getSeverityColors(severity);
  const label = getSeverityLabel(severity, language);
  const Icon =
    severity === 'high'
      ? ShieldAlert
      : severity === 'moderate'
        ? AlertTriangle
        : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 rounded-md border ${colors.bgSubtle} ${colors.border} ${colors.text} ${
        size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      <Icon className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} aria-hidden="true" />
      {label}
    </span>
  );
}

export function AnalysisResultsShell({
  language,
  moduleLabel,
  attributionLabel,
  title,
  sourceFileName,
  headlineLabel,
  headlineValue,
  headlineSub,
  realityLabel,
  realityValue,
  realitySub,
  deltaSummary,
  scoreLabel,
  scoreDisplay,
  scoreBarPercent,
  scoreMeaning,
  scoreFormula,
  showFormulaDetails = true,
  severity,
  breakdownSection,
  redFlags,
  geminiSection,
  sourceSection,
  explanationsSection,
  recommendations,
  checklist,
  checkedIds,
  onToggleCheck,
  onExport,
}: AnalysisResultsShellProps) {
  const t = getTranslations(language);
  const sevColors = getSeverityColors(severity);
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    if (exportOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportOpen]);

  const checkedCount = checklist.filter((c) => checkedIds.includes(c.id)).length;

  return (
    <div className="space-y-8">
      {/* Header action bar above results */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-[#3675F5]">{moduleLabel}</span>
            {attributionLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{attributionLabel}</span>
              </>
            )}
            {sourceFileName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[240px]">{sourceFileName}</span>
              </>
            )}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1535] tracking-tight mt-1 truncate">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            {t.results.printReport}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              aria-expanded={exportOpen}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B1535] rounded-lg hover:bg-[#111F4A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {t.results.downloadReport}
              <ChevronDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
            </button>

            {exportOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onExport('html');
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-[#0B1535] cursor-pointer"
                >
                  {t.results.htmlReport}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onExport('txt');
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-[#0B1535] cursor-pointer"
                >
                  {t.results.txtReport}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onExport('json');
                    setExportOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-[#0B1535] cursor-pointer"
                >
                  {t.results.jsonReport}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Primary Hero Anchor: Headline vs Reality Comparison Card */}
      <section
        aria-label={t.results.headlineVsReality}
        className="rounded-2xl bg-[#0B1535] text-white p-6 sm:p-8 border border-[#1B2D63]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <p className="text-xs font-medium text-slate-300 tracking-[0.01em]">
            {t.results.headlineVsReality}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#FF8C56] font-medium">
            {deltaSummary}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-6">
          <div>
            <p className="text-sm text-slate-300">{headlineLabel}</p>
            <p className="font-mono tabular-nums text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-white mt-1.5">
              {headlineValue}
            </p>
            <p className="text-xs text-slate-400 mt-2">{headlineSub}</p>
          </div>

          <div className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white/8 text-[#FF702E]">
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="pt-5 md:pt-0 md:pl-6 border-t md:border-t-0 md:border-l border-white/15">
            <p className="text-sm text-slate-200">{realityLabel}</p>
            <p className="font-mono tabular-nums text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-[#FF702E] mt-1.5">
              {realityValue}
            </p>
            <p className="text-xs text-slate-300 mt-2">{realitySub}</p>
          </div>
        </div>
      </section>

      {/* 1. Overall Score & Severity Explanation */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">{t.results.overallScore}</p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono tabular-nums text-3xl font-semibold text-[#0B1535]">
                {scoreDisplay}
              </span>
              <span className="text-sm text-slate-500">{scoreLabel}</span>
            </div>
          </div>
          <SeverityIndicator severity={severity} language={language} size="md" />
        </div>

        <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${sevColors.barClass}`}
            style={{ width: `${Math.min(100, Math.max(4, scoreBarPercent))}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 mt-1.5">
          <span>0 · Low</span>
          <span>30–59 · Moderate</span>
          <span>60–100 · High</span>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
          <p className="text-sm text-slate-700 leading-relaxed">
            <span className="font-semibold text-[#0B1535]">{t.results.whatThisMeans}: </span>
            {scoreMeaning}
          </p>
          {showFormulaDetails && scoreFormula && (
            <p className="text-xs font-mono text-slate-500 bg-[#F6F8FB] px-3 py-2 rounded-lg">
              {t.results.formulaUsed}: {scoreFormula}
            </p>
          )}
        </div>
      </section>

      {/* 2. Financial / Risk Breakdown */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="font-display text-lg font-semibold text-[#0B1535] mb-5">
          {t.results.financialBreakdown}
        </h3>
        {breakdownSection}
      </section>

      {/* 3. Detected Red Flags */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="font-display text-lg font-semibold text-[#0B1535]">
            {t.results.detectedRedFlags}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {redFlags.length} {redFlags.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {redFlags.length === 0 ? (
          <div className="py-6 text-sm text-slate-600 flex items-center gap-2.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-4">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
            <span>{t.results.noRedFlags}</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {redFlags.map((flag) => (
              <div key={flag.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SeverityIndicator severity={flag.severity} language={language} />
                    <h4 className="text-sm font-semibold text-[#0B1535]">{flag.title}</h4>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-medium text-slate-700">
                    {flag.metricLabel}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed mt-2">{flag.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3B. Optional Gemini Assisted Supplementary Review */}
      {geminiSection}

      {/* 4. Highlighted Original Clauses / Fee Ledger */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="font-display text-lg font-semibold text-[#0B1535] mb-5">
          {t.results.highlightedSource}
        </h3>
        {sourceSection}
      </section>

      {/* 5. Simple Plain-Language Explanations */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="font-display text-lg font-semibold text-[#0B1535] mb-4">
          {t.results.plainExplanations}
        </h3>
        {explanationsSection}
      </section>

      {/* 6. Recommended Actions */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="font-display text-lg font-semibold text-[#0B1535] mb-4">
          {t.results.recommendedActions}
        </h3>
        <div className="divide-y divide-slate-100">
          {recommendations.map((rec, idx) => (
            <div key={rec.id} className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-[#3675F5] mt-0.5 shrink-0">
                  0{idx + 1}
                </span>
                <div>
                  <h4 className="text-sm font-semibold text-[#0B1535]">{rec.title}</h4>
                  <p className="text-sm text-slate-600 leading-relaxed mt-1">{rec.detail}</p>
                </div>
              </div>
              {rec.impact && (
                <span className="font-mono tabular-nums text-xs font-semibold text-[#15803D] shrink-0 sm:pl-4">
                  {rec.impact}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 7. Interactive Before-You-Sign / Pay Checklist */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-display text-lg font-semibold text-[#0B1535]">
            {t.results.checklistTitle}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {checkedCount} / {checklist.length} {t.results.checklistProgress}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {checklist.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <label
                key={item.id}
                className="flex items-start gap-3 py-3.5 first:pt-1 last:pb-1 cursor-pointer group"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  onClick={() => onToggleCheck(item.id)}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    isChecked
                      ? 'bg-[#16A34A] border-[#16A34A] text-white'
                      : 'bg-white border-slate-300 group-hover:border-[#0B1535]'
                  }`}
                >
                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
                </button>
                <span
                  onClick={() => onToggleCheck(item.id)}
                  className={`text-sm leading-relaxed transition-colors ${
                    isChecked ? 'text-slate-400 line-through' : 'text-slate-700'
                  }`}
                >
                  {item.text}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Mandatory Disclaimer */}
      <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 px-4 py-3.5 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{t.disclaimer}</p>
      </div>
    </div>
  );
}
