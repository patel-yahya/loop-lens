import { Download, Info, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import type { AppSettings } from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { INSURANCE_RULES } from '../utils/insuranceEngine';
import { LanguageSwitcher } from './LanguageSwitcher';

interface SettingsPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  onClearAllHistory: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onClearAllHistory,
  onNotify,
}: SettingsPageProps) {
  const t = getTranslations(settings.language);

  const handleDownloadRulesJson = () => {
    const blob = new Blob([JSON.stringify(INSURANCE_RULES, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'loop-lens-insurance-rules.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('Downloaded configurable insurance rule library JSON.');
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0B1535]">
          {t.nav.settings}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure language, formula visibility, and document privacy retention behavior.
        </p>
      </div>

      {/* Language & Calculation Defaults */}
      <section className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0B1535]">
              Interface &amp; Explanation Language
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Applies to navigation, score meanings, clause explanations, recommendations, and checklists.
            </p>
          </div>
          <LanguageSwitcher
            value={settings.language}
            onChange={(lang) => {
              onUpdateSettings({ language: lang });
              onNotify('Language updated.');
            }}
          />
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0B1535]">
              Show Mathematical Formulas on Results
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Displays the exact IRR monthly solver equation, Claim-Risk weight sum, and Fee-Leak formula under each score.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showFormulaDetails}
            onClick={() =>
              onUpdateSettings({ showFormulaDetails: !settings.showFormulaDetails })
            }
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
              settings.showFormulaDetails ? 'bg-[#0B1535]' : 'bg-slate-200'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.showFormulaDetails ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Privacy & Document Retention */}
      <section className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        <div className="p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#0B1535]">
            <Lock className="w-4 h-4 text-[#FF702E]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold">
              Privacy &amp; Document Retention Policy
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Raw uploaded PDFs, scanned documents, and images <strong>never leave your browser</strong>. Text extraction and on-device trilingual OCR (English, Hindi, and Gujarati — running only on low-text or scanned pages, with a cancel option) execute strictly on your device. Before any plain text is sent transiently for <strong>Gemini assisted</strong> review, sensitive personal identifiers (PAN, Aadhaar, phone numbers, email addresses, payment cards, UPI IDs, IFSC codes, labeled account or policy numbers, names, dates of birth, and addresses) are automatically masked locally. The backend API enforces a strict text-only policy and rejects raw files or base64 uploads, and Loop Lens keeps no permanent remote database of your analyses.
          </p>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#0B1535]">
              Remember Analysis History in This Browser
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Off by default (session-only). When enabled, summaries are stored solely in your device’s localStorage.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.persistHistoryLocally}
            onClick={() => {
              const next = !settings.persistHistoryLocally;
              onUpdateSettings({ persistHistoryLocally: next });
              onNotify(
                next
                  ? 'Local browser history enabled on this device.'
                  : 'Switched back to session-only mode and cleared stored copy.',
              );
            }}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
              settings.persistHistoryLocally ? 'bg-[#3675F5]' : 'bg-slate-200'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.persistHistoryLocally ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#0B1535]">
              Clear All Session &amp; Local Data
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Immediately removes every analysis entry from memory and local browser storage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearAllHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear All Data
          </button>
        </div>
      </section>

      {/* Processing Mode & Capabilities Transparency */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#0B1535]">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold">
            Processing Mode &amp; Privacy Boundaries
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
          <div className="bg-[#F6F8FB] border border-slate-200 rounded-xl p-4 space-y-1.5">
            <p className="font-semibold text-[#0B1535]">Available</p>
            <p>· Exact monthly IRR loan APR calculator &amp; amortization</p>
            <p>· On-device PDF, TXT, and CSV parsing + local trilingual OCR (English, Hindi, Gujarati) for scanned PDFs &amp; screenshots with cancel control</p>
            <p>· Automatic local masking of sensitive personal data before any API request</p>
            <p>· Deterministic {INSURANCE_RULES.length}-rule insurance clause engine</p>
            <p>· Interactive e-commerce cart Fee-Leak &amp; What-If savings simulator</p>
            <p>· Always-on Gemini assisted text-only review &amp; general Terms &amp; Conditions Analyzer</p>
            <p>· Downloadable HTML, TXT, and JSON audit reports</p>
          </div>
          <div className="bg-[#F6F8FB] border border-slate-200 rounded-xl p-4 space-y-1.5">
            <p className="font-semibold text-[#0B1535]">Not Enabled / Boundaries</p>
            <p>· Raw document, PDF, or image uploads to external APIs (disabled and rejected at the server by design for privacy)</p>
            <p>· Multi-device cloud sync (not enabled so uploaded documents and history stay on your device)</p>
            <p>· Password-protected PDFs (unlock locally before uploading)</p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleDownloadRulesJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0B1535] border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Insurance Rule Library (.json)
          </button>
        </div>
      </section>

      {/* Disclaimer */}
      <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 px-4 py-3.5 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{t.disclaimer}</p>
      </div>
    </div>
  );
}
