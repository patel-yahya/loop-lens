import { useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Calculator,
  FileSearch,
  FileText,
  History,
  LayoutDashboard,
  Lock,
  Menu,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { AppRoute, Language } from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';

interface DashboardShellProps {
  route: AppRoute;
  language: Language;
  historyCount: number;
  persistLocally: boolean;
  onNavigate: (route: AppRoute) => void;
  onLanguageChange: (lang: Language) => void;
  children: ReactNode;
}

export function DashboardShell({
  route,
  language,
  historyCount,
  persistLocally,
  onNavigate,
  onLanguageChange,
  children,
}: DashboardShellProps) {
  const t = getTranslations(language);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems: Array<{
    id: AppRoute;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: t.nav.overview, icon: LayoutDashboard },
    { id: 'loan', label: t.nav.loanAnalyzer, icon: Calculator },
    { id: 'insurance', label: t.nav.insuranceAnalyzer, icon: FileSearch },
    { id: 'cart', label: t.nav.cartAnalyzer, icon: ShoppingBag },
    { id: 'terms', label: t.nav.termsAnalyzer, icon: FileText },
    { id: 'history', label: t.nav.history, icon: History, count: historyCount },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const currentLabel = navItems.find((n) => n.id === route)?.label ?? t.nav.overview;

  const handleSelect = (target: AppRoute) => {
    setSidebarOpen(false);
    onNavigate(target);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1535] text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <BrandLogo variant="dark" size="sm" onClick={() => handleSelect('landing')} />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#162552] text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#FF702E]' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-white/10 space-y-3 shrink-0">
        <div className="flex items-start gap-2 text-[11px] text-slate-400 leading-snug">
          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {persistLocally
              ? 'Local browser storage enabled. Clear anytime in Settings.'
              : t.common.localSessionBadge}
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleSelect('landing')}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/6 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          {t.nav.backToSite}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-[#0B1535]">
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#0B1535]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Workspace Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-[#0B1535] rounded-lg border border-slate-200 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="text-slate-400 hover:text-[#0B1535] transition-colors cursor-pointer hidden sm:inline whitespace-nowrap"
              >
                Loop Lens
              </button>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-[#0B1535] truncate">
                {currentLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitcher value={language} onChange={onLanguageChange} compact />
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
