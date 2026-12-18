import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  FileSearch,
  FileText,
  ShoppingBag,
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
import type { AppRoute, HistoryEntry, Language, ModuleType } from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { formatShortDate } from '../utils/format';
import { analyzeLoan } from '../utils/loanEngine';
import { analyzeCart } from '../utils/cartEngine';
import { SeverityIndicator } from './AnalysisResultsShell';

interface DashboardOverviewProps {
  language: Language;
  history: HistoryEntry[];
  onNavigate: (route: AppRoute) => void;
  onOpenHistoryEntry: (entry: HistoryEntry) => void;
}

export function DashboardOverview({
  language,
  history,
  onNavigate,
  onOpenHistoryEntry,
}: DashboardOverviewProps) {
  const t = getTranslations(language);
  const [filter, setFilter] = useState<'all' | ModuleType>('all');

  const stats = useMemo(() => {
    const highCount = history.filter((h) => h.severity === 'high').length;
    const moderateCount = history.filter((h) => h.severity === 'moderate').length;
    const lowCount = history.filter((h) => h.severity === 'low').length;

    const loanEntries = history.filter((h) => h.payload.module === 'loan');
    const avgSpread =
      loanEntries.length > 0
        ? loanEntries.reduce((acc, h) => {
            if (h.payload.module !== 'loan') return acc;
            return acc + analyzeLoan(h.payload.input).aprSpread;
          }, 0) / loanEntries.length
        : null;

    const cartEntries = history.filter((h) => h.payload.module === 'cart');
    const avgLeak =
      cartEntries.length > 0
        ? cartEntries.reduce((acc, h) => {
            if (h.payload.module !== 'cart') return acc;
            return acc + analyzeCart(h.payload.input).feeLeakPercent;
          }, 0) / cartEntries.length
        : null;

    return {
      total: history.length,
      highCount,
      moderateCount,
      lowCount,
      loanCount: loanEntries.length,
      cartCount: cartEntries.length,
      avgSpread,
      avgLeak,
    };
  }, [history]);

  const riskChartData = [
    {
      name: language === 'hi' ? 'उच्च जोखिम' : language === 'gu' ? 'ઊંચું જોખમ' : 'High Risk',
      count: stats.highCount,
      color: '#DC2626',
    },
    {
      name: language === 'hi' ? 'मध्यम' : language === 'gu' ? 'મધ્યમ' : 'Moderate',
      count: stats.moderateCount,
      color: '#D97706',
    },
    {
      name: language === 'hi' ? 'कम जोखिम' : language === 'gu' ? 'ઓછું જોખમ' : 'Low Risk',
      count: stats.lowCount,
      color: '#16A34A',
    },
  ];

  const filteredRecent = useMemo(() => {
    const list = filter === 'all' ? history : history.filter((h) => h.module === filter);
    return list.slice(0, 6);
  }, [history, filter]);

  const quickTools: Array<{
    module: ModuleType;
    title: string;
    desc: string;
    tag: string;
    icon: typeof Calculator;
    accentBg: string;
  }> = [
    {
      module: 'loan',
      title: t.solution.loanTitle,
      desc: 'Calculate true IRR-based APR, upfront deductions, and net cash disbursed.',
      tag: 'IRR APR Engine',
      icon: Calculator,
      accentBg: 'bg-[#0B1535]',
    },
    {
      module: 'insurance',
      title: t.solution.insuranceTitle,
      desc: 'Scan policy PDFs or text for waiting periods, room-rent caps, and co-pay clauses.',
      tag: '12 Clause Rules',
      icon: FileSearch,
      accentBg: 'bg-[#3675F5]',
    },
    {
      module: 'cart',
      title: t.solution.cartTitle,
      desc: 'Expose small-cart, handling, surge, delivery, and compounding GST fees.',
      tag: 'Fee-Leak Audit',
      icon: ShoppingBag,
      accentBg: 'bg-[#FF702E]',
    },
    {
      module: 'terms',
      title: t.solution.termsTitle,
      desc: 'Convert any PDF, scan, or photo locally into masked text and audit hidden terms.',
      tag: 'Gemini assisted',
      icon: FileText,
      accentBg: 'bg-[#0B1535]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Heading */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
          {t.dashboard.welcome}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{t.dashboard.subtitle}</p>
      </div>

      {/* 4-Column KPI Strip with Honest Zero-States */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">{t.dashboard.totalAnalyses}</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#0B1535] mt-2">
            {stats.total}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {stats.total === 0 ? 'No analyses yet' : 'Completed this session'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">{t.dashboard.highRiskFound}</p>
          <p
            className={`font-mono tabular-nums text-3xl font-semibold mt-2 ${
              stats.highCount > 0 ? 'text-[#DC2626]' : 'text-[#0B1535]'
            }`}
          >
            {stats.highCount}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {stats.moderateCount} moderate · {stats.lowCount} low
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">{t.dashboard.avgAprSpread}</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#FF702E] mt-2">
            {stats.avgSpread !== null
              ? `${stats.avgSpread >= 0 ? '+' : ''}${stats.avgSpread.toFixed(1)}%`
              : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {stats.loanCount > 0
              ? `Across ${stats.loanCount} loan ${stats.loanCount === 1 ? 'audit' : 'audits'}`
              : 'Run a loan analysis'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">{t.dashboard.avgFeeLeak}</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#3675F5] mt-2">
            {stats.avgLeak !== null ? `${stats.avgLeak.toFixed(1)}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {stats.cartCount > 0
              ? `Across ${stats.cartCount} cart ${stats.cartCount === 1 ? 'audit' : 'audits'}`
              : 'Run a cart analysis'}
          </p>
        </div>
      </div>

      {/* Quick Access to All 3 Analyzers */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-[#0B1535]">
          {t.dashboard.quickAccess}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.module}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`w-9 h-9 rounded-xl ${tool.accentBg} text-white inline-flex items-center justify-center`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{tool.tag}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0B1535] mt-4">
                    {tool.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{tool.desc}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onNavigate(tool.module)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.solution.openTool}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Risk Overview Chart + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="font-display text-base font-semibold text-[#0B1535]">
              {t.dashboard.riskOverview}
            </h2>
            <span className="text-xs text-slate-400">Session audits</span>
          </div>

          {history.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-3">
              <p className="text-sm font-medium text-[#0B1535]">No risk data yet</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Complete a loan, insurance policy, or cart analysis to visualize your risk breakdown here.
              </p>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskChartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#475569', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: '#F8FAFC' }}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={64}>
                    {riskChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-[#0B1535]">
              {t.dashboard.recentActivity}
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-[#3675F5] hover:underline cursor-pointer"
              >
                {t.dashboard.viewAll}
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-2">
              <p className="text-sm font-medium text-[#0B1535]">No recent activity</p>
              <p className="text-xs text-slate-500 max-w-xs">
                Every audit you submit during this session will appear here for quick access.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {history.slice(0, 4).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onOpenHistoryEntry(entry)}
                  className="w-full text-left py-3 first:pt-1 last:pb-1 hover:bg-slate-50/80 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#0B1535] truncate">
                      {entry.title}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      {formatShortDate(entry.createdAt, language)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
                    <span>{t.common[entry.module]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {entry.realityMetric}
                    </span>
                    {entry.geminiAssisted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[11px] text-[#3675F5]">{t.common.geminiAssisted}</span>
                      </>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Analyses Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#0B1535]">
            {t.dashboard.recentAnalyses}
          </h2>

          <div className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start sm:self-auto">
            {(['all', 'loan', 'insurance', 'cart', 'terms'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab
                    ? 'bg-white text-[#0B1535] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1535]'
                }`}
              >
                {t.common[tab]}
              </button>
            ))}
          </div>
        </div>

        {filteredRecent.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#0B1535]">
              {history.length === 0 ? 'No analyses performed yet' : 'No analyses match this filter'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {history.length === 0
                ? 'Choose an analyzer above to enter your own figures or upload a document.'
                : 'Switch the filter back to All or start a new analysis in this category.'}
            </p>
            {history.length === 0 && (
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('loan')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] rounded-lg cursor-pointer"
                >
                  {t.nav.loanAnalyzer}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('insurance')}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1535] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  {t.nav.insuranceAnalyzer}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cart')}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1535] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {t.nav.cartAnalyzer}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="px-3.5 py-2 text-xs font-medium text-[#0B1535] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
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
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-[#F9FAFC]">
                  <th className="py-2.5 px-6 font-medium">Analysis</th>
                  <th className="py-2.5 px-4 font-medium">Module</th>
                  <th className="py-2.5 px-4 font-medium">Headline</th>
                  <th className="py-2.5 px-4 font-medium">Reality</th>
                  <th className="py-2.5 px-4 font-medium text-right">Score</th>
                  <th className="py-2.5 px-4 font-medium">Risk Level</th>
                  <th className="py-2.5 px-6 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecent.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#0B1535] truncate max-w-[240px]">
                        {entry.title}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatShortDate(entry.createdAt, language)}
                        {entry.geminiAssisted ? ` · ${t.common.geminiAssisted}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {t.common[entry.module]}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {entry.headlineMetric}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-[#0B1535] whitespace-nowrap">
                      {entry.realityMetric}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-[#0B1535] whitespace-nowrap">
                      {entry.module === 'cart'
                        ? `${entry.scoreValue.toFixed(1)}%`
                        : `${entry.scoreValue}/100`}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <SeverityIndicator severity={entry.severity} language={language} />
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenHistoryEntry(entry)}
                        className="text-xs font-medium text-[#3675F5] hover:underline cursor-pointer"
                      >
                        {t.dashboard.open}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quiet Disclaimer */}
      <p className="text-xs text-slate-500 leading-relaxed">{t.disclaimer}</p>
    </div>
  );
}
