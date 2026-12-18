import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  AppRoute,
  AppSettings,
  CartAnalysisResult,
  GeminiModuleReview,
  HistoryEntry,
  InsuranceAnalysisResult,
  Language,
  LoanAnalysisResult,
  TermsAnalysisResult,
} from './types/analysis';
import { formatINR, formatPercent } from './utils/format';
import { LandingPage } from './components/LandingPage';
import { DashboardShell } from './components/DashboardShell';
import { DashboardOverview } from './components/DashboardOverview';
import { LoanAnalyzer, type LoanPreset } from './components/LoanAnalyzer';
import { InsuranceAnalyzer, type InsurancePreset } from './components/InsuranceAnalyzer';
import { CartAnalyzer, type CartPreset } from './components/CartAnalyzer';
import { TermsAnalyzer, type TermsPreset } from './components/TermsAnalyzer';
import { AnalysisHistory } from './components/AnalysisHistory';
import { SettingsPage } from './components/SettingsPage';

const HISTORY_STORAGE_KEY = 'loop_lens_local_history_v1';
const SETTINGS_STORAGE_KEY = 'loop_lens_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  persistHistoryLocally: false, // Session-only by default for privacy
  showFormulaDetails: true,
};

function parseRouteFromHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  const valid: AppRoute[] = [
    'landing',
    'overview',
    'loan',
    'insurance',
    'cart',
    'terms',
    'history',
    'settings',
  ];
  if (hash === 'dashboard') return 'overview';
  if (valid.includes(hash as AppRoute)) return hash as AppRoute;
  return 'landing';
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      language:
        parsed.language === 'hi' || parsed.language === 'gu' || parsed.language === 'en'
          ? parsed.language
          : 'en',
      persistHistoryLocally: Boolean(parsed.persistHistoryLocally),
      showFormulaDetails:
        typeof parsed.showFormulaDetails === 'boolean' ? parsed.showFormulaDetails : true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialHistory(persist: boolean): HistoryEntry[] {
  if (!persist) return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<HistoryEntry & { isIllustrative?: boolean }>;
    if (!Array.isArray(parsed)) return [];
    // Sanitize any legacy preloaded sample entries from earlier versions
    return parsed
      .filter((item) => item && !item.isIllustrative && !String(item.id ?? '').startsWith('demo-'))
      .map((item) => {
        const { isIllustrative: _drop, ...clean } = item;
        void _drop;
        return clean;
      });
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromHash());
  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadInitialHistory(loadInitialSettings().persistHistoryLocally),
  );

  // Rehydration presets used strictly when reopening a saved History entry
  const [loanPreset, setLoanPreset] = useState<LoanPreset | null>(null);
  const [insurancePreset, setInsurancePreset] = useState<InsurancePreset | null>(null);
  const [cartPreset, setCartPreset] = useState<CartPreset | null>(null);
  const [termsPreset, setTermsPreset] = useState<TermsPreset | null>(null);
  const [sessionResetKey, setSessionResetKey] = useState(0);

  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Keep hash synchronized with route
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateToRoute = useCallback((next: AppRoute, preservePreset: boolean) => {
    if (!preservePreset) {
      setLoanPreset(null);
      setInsurancePreset(null);
      setCartPreset(null);
      setTermsPreset(null);
      setSessionResetKey((k) => k + 1);
    }
    setRoute(next);
    const targetHash = next === 'landing' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigate = useCallback(
    (next: AppRoute) => {
      navigateToRoute(next, false);
    },
    [navigateToRoute],
  );

  // Sync settings and opt-in local history
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      if (settings.persistHistoryLocally) {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
      } else {
        window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues safely
    }
  }, [settings, history]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setSettings((prev) => ({ ...prev, language: lang }));
  }, []);

  const handleOpenHistoryEntry = useCallback(
    (entry: HistoryEntry) => {
      setLoanPreset(null);
      setInsurancePreset(null);
      setCartPreset(null);
      setTermsPreset(null);
      setSessionResetKey((k) => k + 1);

      if (entry.payload.module === 'loan') {
        setLoanPreset({
          historyId: entry.id,
          input: { ...entry.payload.input },
          geminiReview: entry.payload.geminiReview ?? null,
        });
        navigateToRoute('loan', true);
      } else if (entry.payload.module === 'insurance') {
        setInsurancePreset({
          historyId: entry.id,
          input: { ...entry.payload.input },
          geminiReview: entry.payload.geminiReview ?? null,
        });
        navigateToRoute('insurance', true);
      } else if (entry.payload.module === 'cart') {
        setCartPreset({
          historyId: entry.id,
          input: { ...entry.payload.input },
          geminiReview: entry.payload.geminiReview ?? null,
        });
        navigateToRoute('cart', true);
      } else {
        setTermsPreset({
          input: { ...entry.payload.input },
          result: entry.payload.result,
        });
        navigateToRoute('terms', true);
      }
    },
    [navigateToRoute],
  );

  const handleSaveLoan = useCallback(
    (result: LoanAnalysisResult): string => {
      const id = `loan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: HistoryEntry = {
        id,
        module: 'loan',
        title: result.input.label || 'Loan Transparency Audit',
        headlineMetric: `${formatPercent(result.input.advertisedRate, 1)} advertised`,
        realityMetric: `${formatPercent(result.trueApr, 1)} true APR`,
        scoreLabel: 'Cost Exposure',
        scoreValue: result.exposureScore,
        severity: result.severity,
        createdAt: result.analyzedAt,
        sourceFileName: result.input.sourceFileName,
        payload: { module: 'loan', input: { ...result.input } },
      };
      setHistory((prev) => [entry, ...prev]);
      notify('Loan analysis saved to history.');
      return id;
    },
    [notify],
  );

  const handleSaveInsurance = useCallback(
    (result: InsuranceAnalysisResult): string => {
      const id = `ins-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: HistoryEntry = {
        id,
        module: 'insurance',
        title: result.input.policyName || 'Insurance Policy Review',
        headlineMetric: `${result.sentenceCount} clauses`,
        realityMetric: `${result.matches.length} flagged`,
        scoreLabel: 'Claim-Risk Score',
        scoreValue: result.claimRiskScore,
        severity: result.severity,
        createdAt: result.analyzedAt,
        sourceFileName: result.input.sourceFileName,
        payload: { module: 'insurance', input: { ...result.input } },
      };
      setHistory((prev) => [entry, ...prev]);
      notify('Insurance analysis saved to history.');
      return id;
    },
    [notify],
  );

  const handleSaveCart = useCallback(
    (result: CartAnalysisResult): string => {
      const id = `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: HistoryEntry = {
        id,
        module: 'cart',
        title: result.input.label || 'Online Shopping Cart Audit',
        headlineMetric: `${formatINR(result.input.itemTotal, 2)} items`,
        realityMetric: `${formatINR(result.trueLandedCost, 2)} final bill`,
        scoreLabel: 'Fee-Leak',
        scoreValue: Number(result.feeLeakPercent.toFixed(1)),
        severity: result.severity,
        createdAt: result.analyzedAt,
        sourceFileName: result.input.sourceFileName,
        payload: { module: 'cart', input: { ...result.input } },
      };
      setHistory((prev) => [entry, ...prev]);
      notify('Cart analysis saved to history.');
      return id;
    },
    [notify],
  );

  const handleSaveTerms = useCallback(
    (result: TermsAnalysisResult): string => {
      const id = `terms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: HistoryEntry = {
        id,
        module: 'terms',
        title: result.input.title || result.detectedTitle || 'Terms & Conditions Review',
        headlineMetric: result.documentType || 'Agreement',
        realityMetric: result.verdictLabel,
        scoreLabel: 'Exposure Score',
        scoreValue: result.exposureScore,
        severity: result.severity,
        createdAt: result.analyzedAt,
        sourceFileName: result.input.sourceFileName,
        geminiAssisted: true,
        payload: { module: 'terms', input: { ...result.input }, result },
      };
      setHistory((prev) => [entry, ...prev]);
      notify('Terms analysis saved to history.');
      return id;
    },
    [notify],
  );

  const handleUpdateHistoryReview = useCallback(
    (historyId: string, review: GeminiModuleReview) => {
      setHistory((prev) =>
        prev.map((entry) => {
          if (entry.id !== historyId) return entry;
          if (entry.payload.module === 'terms') return entry;
          return {
            ...entry,
            geminiAssisted: true,
            payload: {
              ...entry.payload,
              geminiReview: review,
            },
          };
        }),
      );
    },
    [],
  );

  const handleDeleteEntry = useCallback(
    (id: string) => {
      setHistory((prev) => prev.filter((item) => item.id !== id));
      notify('Analysis removed from history.');
    },
    [notify],
  );

  const handleClearAll = useCallback(() => {
    setHistory([]);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
    notify('All session and local history cleared.');
  }, [notify]);

  return (
    <>
      {route === 'landing' ? (
        <LandingPage
          language={settings.language}
          onLanguageChange={setLanguage}
          onNavigate={navigate}
        />
      ) : (
        <DashboardShell
          route={route}
          language={settings.language}
          historyCount={history.length}
          persistLocally={settings.persistHistoryLocally}
          onNavigate={navigate}
          onLanguageChange={setLanguage}
        >
          {route === 'overview' && (
            <DashboardOverview
              language={settings.language}
              history={history}
              onNavigate={navigate}
              onOpenHistoryEntry={handleOpenHistoryEntry}
            />
          )}

          {route === 'loan' && (
            <LoanAnalyzer
              key={`loan-${sessionResetKey}`}
              language={settings.language}
              showFormulaDetails={settings.showFormulaDetails}
              initialPreset={loanPreset}
              onSaveHistory={handleSaveLoan}
              onUpdateHistoryReview={handleUpdateHistoryReview}
            />
          )}

          {route === 'insurance' && (
            <InsuranceAnalyzer
              key={`insurance-${sessionResetKey}`}
              language={settings.language}
              showFormulaDetails={settings.showFormulaDetails}
              initialPreset={insurancePreset}
              onSaveHistory={handleSaveInsurance}
              onUpdateHistoryReview={handleUpdateHistoryReview}
            />
          )}

          {route === 'cart' && (
            <CartAnalyzer
              key={`cart-${sessionResetKey}`}
              language={settings.language}
              showFormulaDetails={settings.showFormulaDetails}
              initialPreset={cartPreset}
              onSaveHistory={handleSaveCart}
              onUpdateHistoryReview={handleUpdateHistoryReview}
            />
          )}

          {route === 'terms' && (
            <TermsAnalyzer
              key={`terms-${sessionResetKey}`}
              language={settings.language}
              showFormulaDetails={settings.showFormulaDetails}
              initialPreset={termsPreset}
              onSaveHistory={handleSaveTerms}
            />
          )}

          {route === 'history' && (
            <AnalysisHistory
              language={settings.language}
              history={history}
              onOpenEntry={handleOpenHistoryEntry}
              onDeleteEntry={handleDeleteEntry}
              onClearAll={handleClearAll}
              onNavigate={navigate}
              onNotify={notify}
            />
          )}

          {route === 'settings' && (
            <SettingsPage
              settings={settings}
              onUpdateSettings={updateSettings}
              onClearAllHistory={handleClearAll}
              onNotify={notify}
            />
          )}
        </DashboardShell>
      )}

      {/* Subtle Non-Blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0B1535] text-white border border-white/15 rounded-xl px-4 py-3 shadow-xl flex items-center gap-3 text-xs no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
          <span className="leading-snug flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
