import { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import type { AppRoute, HistoryEntry, Language, ModuleType, Severity } from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { formatShortDate } from '../utils/format';
import { analyzeLoan } from '../utils/loanEngine';
import { analyzeInsurancePolicy } from '../utils/insuranceEngine';
import { analyzeCart } from '../utils/cartEngine';
import {
  exportCartReport,
  exportInsuranceReport,
  exportLoanReport,
  exportTermsReport,
} from '../utils/reportExport';
import { SeverityIndicator } from './AnalysisResultsShell';

interface AnalysisHistoryProps {
  language: Language;
  history: HistoryEntry[];
  onOpenEntry: (entry: HistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onNavigate: (route: AppRoute) => void;
  onNotify: (msg: string) => void;
}

export function AnalysisHistory({
  language,
  history,
  onOpenEntry,
  onDeleteEntry,
  onClearAll,
  onNavigate,
  onNotify,
}: AnalysisHistoryProps) {
  const t = getTranslations(language);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'all' | ModuleType>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (moduleFilter !== 'all' && item.module !== moduleFilter) return false;
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.headlineMetric} ${item.realityMetric} ${item.sourceFileName ?? ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [history, search, moduleFilter, severityFilter]);

  const handleQuickExport = (entry: HistoryEntry) => {
    if (entry.payload.module === 'loan') {
      const r = analyzeLoan(entry.payload.input, language);
      exportLoanReport(r, 'html', [], language, entry.payload.geminiReview);
    } else if (entry.payload.module === 'insurance') {
      const r = analyzeInsurancePolicy(entry.payload.input, language);
      exportInsuranceReport(r, 'html', [], language, entry.payload.geminiReview);
    } else if (entry.payload.module === 'cart') {
      const r = analyzeCart(entry.payload.input, language);
      exportCartReport(r, 'html', [], language, entry.payload.geminiReview);
    } else {
      exportTermsReport(entry.payload.result, 'html', [], language);
    }
    onNotify(`Downloaded report for "${entry.title}".`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
            {t.nav.history}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Reopen any analysis in the current session, export reports, or remove entries.
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {t.common.clearAll}
            </button>
          </div>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            aria-label={t.common.search}
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F6F8FB] border border-slate-200 rounded-lg focus:bg-white focus:border-[#3675F5]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-xs">
            {(['all', 'loan', 'insurance', 'cart', 'terms'] as const).map((mod) => (
              <button
                key={mod}
                type="button"
                onClick={() => setModuleFilter(mod)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                  moduleFilter === mod
                    ? 'bg-white text-[#0B1535] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1535]'
                }`}
              >
                {t.common[mod]}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | Severity)}
            className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
          >
            <option value="all">All Risk Levels</option>
            <option value="high">High Risk</option>
            <option value="moderate">Moderate Risk</option>
            <option value="low">Low Risk</option>
          </select>
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="space-y-1.5">
              <p className="font-display text-base font-semibold text-[#0B1535]">
                {history.length === 0 ? 'No analyses saved yet' : 'No matching analyses'}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {history.length === 0
                  ? 'Start a new Loan, Insurance, Cart, or Terms & Conditions analysis to build your audit history.'
                  : 'Try adjusting your search query or clearing the module/severity filter.'}
              </p>
            </div>
            {history.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('loan')}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-[#0B1535] hover:bg-[#142352] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.nav.loanAnalyzer}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('insurance')}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1535] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.nav.insuranceAnalyzer}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cart')}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1535] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.nav.cartAnalyzer}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1535] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.nav.termsAnalyzer}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-[#F9FAFC] text-xs text-slate-500">
                  <th className="py-3 px-6 font-medium">Title &amp; Source</th>
                  <th className="py-3 px-4 font-medium">Module</th>
                  <th className="py-3 px-4 font-medium">Headline</th>
                  <th className="py-3 px-4 font-medium">Reality</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-4 font-medium">Severity</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="font-medium text-[#0B1535] hover:text-[#3675F5] text-left cursor-pointer truncate max-w-[260px] block"
                      >
                        {entry.title}
                      </button>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatShortDate(entry.createdAt, language)}
                        {entry.sourceFileName ? ` · ${entry.sourceFileName}` : ''}
                        {entry.geminiAssisted ? ` · ${t.common.geminiAssisted}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {t.common[entry.module]}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {entry.headlineMetric}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs font-semibold text-[#0B1535] whitespace-nowrap">
                      {entry.realityMetric}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-right text-[#0B1535] whitespace-nowrap">
                      {entry.module === 'cart'
                        ? `${entry.scoreValue.toFixed(1)}%`
                        : `${entry.scoreValue}/100`}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <SeverityIndicator severity={entry.severity} language={language} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenEntry(entry)}
                          className="text-xs font-medium text-[#3675F5] hover:underline cursor-pointer"
                        >
                          {t.dashboard.open}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickExport(entry)}
                          title="Download HTML report"
                          aria-label={`Download report for ${entry.title}`}
                          className="p-1 text-slate-500 hover:text-[#0B1535] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          title="Remove from history"
                          aria-label={`Remove ${entry.title}`}
                          className="p-1 text-slate-400 hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">{t.sessionPrivacyShort}</p>
    </div>
  );
}
