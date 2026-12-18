import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Eye,
  FileSearch,
  FileText,
  Lock,
  Menu,
  Scale,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { AppRoute, Language, ModuleType } from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LandingPageProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: AppRoute) => void;
}

const TRUST_IMAGE_SRC = '/src/assets/images/trust_optical_lens_1796476601762.jpg';

export function LandingPage({
  language,
  onLanguageChange,
  onNavigate,
}: LandingPageProps) {
  const t = getTranslations(language);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<ModuleType>('loan');
  const [imgError, setImgError] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-white text-[#0B1535]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#0B1535]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single clean brand wordmark */}
          <BrandLogo variant="dark" onClick={() => scrollToSection('top')} />

          {/* Zone 2: 4 single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-white/50"
            >
              {t.nav.home}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-white/50"
            >
              {t.nav.howItWorks}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-white/50"
            >
              {t.nav.features}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-white/50"
            >
              {t.nav.about}
            </button>
          </nav>

          {/* Zone 3: Single primary action (+ mobile menu toggle on small screens) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.nav.getStarted}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 text-slate-200 hover:text-white rounded-lg border border-white/15 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0B1535] border-t border-white/10 px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => scrollToSection('top')}
              className="block w-full text-left px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              {t.nav.home}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="block w-full text-left px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              {t.nav.howItWorks}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="block w-full text-left px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              {t.nav.features}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="block w-full text-left px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer"
            >
              {t.nav.about}
            </button>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <LanguageSwitcher value={language} onChange={onLanguageChange} variant="dark" compact />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('overview');
                }}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#FF702E] rounded-lg cursor-pointer"
              >
                {t.nav.getStarted}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* HERO SECTION — Deep Navy #0B1535 */}
        <section className="bg-[#0B1535] text-white pt-14 pb-20 lg:pt-20 lg:pb-24 border-b border-[#1B2D63]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Column: Core Proposition */}
              <div className="lg:col-span-6 space-y-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-300">
                  <span className="font-medium text-[#FF8C56]">{t.tagline}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Loans · Insurance · Carts · Terms &amp; Conditions</span>
                </div>

                <h1 className="font-display font-bold tracking-[-0.03em] text-white text-balance text-[clamp(2.25rem,4.2vw,3.65rem)] leading-[1.08]">
                  {t.hero.headline}
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  {t.hero.subheadline}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('overview')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t.hero.primaryCta}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('features')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 border border-white/20 hover:border-white/40 hover:text-white rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t.hero.secondaryCta}
                  </button>
                </div>

                {/* Direct Analyzer Links + Language Control */}
                <div className="pt-6 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">{t.hero.openToolLabel}</span>
                    <LanguageSwitcher value={language} onChange={onLanguageChange} variant="dark" compact />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => onNavigate('loan')}
                      className="inline-flex items-center gap-1 text-slate-200 hover:text-[#FF8C56] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.nav.loanAnalyzer}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('insurance')}
                      className="inline-flex items-center gap-1 text-slate-200 hover:text-[#FF8C56] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.nav.insuranceAnalyzer}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('cart')}
                      className="inline-flex items-center gap-1 text-slate-200 hover:text-[#FF8C56] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.nav.cartAnalyzer}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('terms')}
                      className="inline-flex items-center gap-1 text-slate-200 hover:text-[#FF8C56] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.nav.termsAnalyzer}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Interactive Product Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl bg-[#101D45] border border-white/12 p-5 sm:p-6 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                    <div>
                      <p className="text-sm font-semibold text-white font-display">
                        {t.hero.previewTitle}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{t.hero.previewSubtitle}</p>
                    </div>
                    <div
                      role="tablist"
                      aria-label="Preview module"
                      className="inline-flex items-center p-0.5 bg-[#0B1535] border border-white/10 rounded-lg"
                    >
                      {(['loan', 'insurance', 'cart'] as ModuleType[]).map((mod) => (
                        <button
                          key={mod}
                          type="button"
                          role="tab"
                          aria-selected={activePreview === mod}
                          onClick={() => setActivePreview(mod)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            activePreview === mod
                              ? 'bg-[#3675F5] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {t.common[mod]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Spotlight Panel */}
                  <div className="py-5 border-b border-white/10">
                    {activePreview === 'loan' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between text-xs text-slate-300">
                          <span>Personal Loan · ₹1,00,000 · 12 mo</span>
                          <span className="text-[#FF8C56] font-mono tabular-nums font-medium">
                            +7.6% APR gap
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-slate-400">Advertised Rate</p>
                            <p className="font-mono tabular-nums text-3xl font-semibold text-white mt-1">
                              15.0%
                            </p>
                            <div className="h-2 bg-white/10 rounded-full mt-3 overflow-hidden">
                              <div className="h-full bg-[#3675F5] rounded-full w-[58%]" />
                            </div>
                          </div>
                          <div>
                            <p className="text-xs text-slate-300">True APR (IRR)</p>
                            <p className="font-mono tabular-nums text-3xl font-semibold text-[#FF702E] mt-1">
                              22.6%
                            </p>
                            <div className="h-2 bg-white/10 rounded-full mt-3 overflow-hidden">
                              <div className="h-full bg-[#FF702E] rounded-full w-[88%]" />
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
                          <div>
                            <p className="text-slate-400">Monthly EMI</p>
                            <p className="font-mono tabular-nums text-white font-medium mt-0.5">
                              ₹9,026
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Net Received</p>
                            <p className="font-mono tabular-nums text-white font-medium mt-0.5">
                              ₹96,140
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Deductions</p>
                            <p className="font-mono tabular-nums text-[#FF8C56] font-medium mt-0.5">
                              ₹3,860
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {activePreview === 'insurance' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between text-xs text-slate-300">
                          <span>Family Health Shield · Sample Wording</span>
                          <span className="text-[#F87171] font-medium">High Claim-Risk</span>
                        </div>
                        <div className="flex items-baseline justify-between gap-4">
                          <div>
                            <p className="text-xs text-slate-400">Claim-Risk Score</p>
                            <p className="font-mono tabular-nums text-3xl font-semibold text-[#FF702E] mt-1">
                              100 <span className="text-base text-slate-400 font-normal">/ 100</span>
                            </p>
                          </div>
                          <div className="text-right text-xs text-slate-300">
                            <p className="font-mono tabular-nums text-white font-medium">
                              8 clauses flagged
                            </p>
                            <p className="text-slate-400 mt-0.5">Weight sum 52 × 2 (capped)</p>
                          </div>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed bg-[#0B1535] border border-white/10 rounded-lg p-3 font-mono">
                          “Room rent is <span className="text-[#FF8C56] underline">capped at 1% of Sum Insured</span>; higher categories trigger a <span className="text-[#F87171] underline">proportionate deduction</span> across surgeon &amp; OT fees.”
                        </p>
                      </div>
                    )}

                    {activePreview === 'cart' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between text-xs text-slate-300">
                          <span>Quick-Commerce Order · Sample</span>
                          <span className="text-[#FF8C56] font-mono tabular-nums font-medium">
                            +26.7% Fee-Leak
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-slate-400">Item Total</p>
                            <p className="font-mono tabular-nums text-3xl font-semibold text-white mt-1">
                              ₹420.00
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-300">True Landed Cost</p>
                            <p className="font-mono tabular-nums text-3xl font-semibold text-[#FF702E] mt-1">
                              ₹532.10
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
                          <div>
                            <p className="text-slate-400">Small-cart</p>
                            <p className="font-mono tabular-nums text-white mt-0.5">₹35.00</p>
                          </div>
                          <div>
                            <p className="text-slate-400">Delivery</p>
                            <p className="font-mono tabular-nums text-white mt-0.5">₹30.00</p>
                          </div>
                          <div>
                            <p className="text-slate-400">Surge + Hdl</p>
                            <p className="font-mono tabular-nums text-white mt-0.5">₹30.00</p>
                          </div>
                          <div>
                            <p className="text-slate-400">GST (18%)</p>
                            <p className="font-mono tabular-nums text-[#FF8C56] mt-0.5">₹17.10</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* All 3 Transparency Indicators Always Visible */}
                  <div className="grid grid-cols-3 divide-x divide-white/10 pt-4 text-left">
                    <button
                      type="button"
                      onClick={() => onNavigate('loan')}
                      className="pr-3 group cursor-pointer text-left"
                    >
                      <p className="text-[11px] text-slate-400 group-hover:text-slate-200 transition-colors">
                        Loan True APR
                      </p>
                      <p className="font-mono tabular-nums text-sm font-semibold text-white mt-0.5">
                        15% → <span className="text-[#FF702E]">22.6%</span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('insurance')}
                      className="px-3 group cursor-pointer text-left"
                    >
                      <p className="text-[11px] text-slate-400 group-hover:text-slate-200 transition-colors">
                        Policy Risk
                      </p>
                      <p className="font-mono tabular-nums text-sm font-semibold text-white mt-0.5">
                        8 flags · <span className="text-[#F87171]">High</span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('cart')}
                      className="pl-3 group cursor-pointer text-left"
                    >
                      <p className="text-[11px] text-slate-400 group-hover:text-slate-200 transition-colors">
                        Cart Fee-Leak
                      </p>
                      <p className="font-mono tabular-nums text-sm font-semibold text-white mt-0.5">
                        +₹112.10 · <span className="text-[#FF702E]">26.7%</span>
                      </p>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Full-Width 4-Column Proof Strip */}
            <div className="mt-14 pt-8 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-white">IRR-Exact</p>
                <p className="text-xs text-slate-400 mt-1">Monthly cash-flow APR solver</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-white">12 Rules</p>
                <p className="text-xs text-slate-400 mt-1">Weighted insurance clause checks</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-white">3 Languages</p>
                <p className="text-xs text-slate-400 mt-1">English, हिन्दी, and ગુજરાતી</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl font-semibold text-white">On-Device OCR</p>
                <p className="text-xs text-slate-400 mt-1">Raw documents never leave your browser</p>
              </div>
            </div>
          </div>
        </section>

        {/* PROBLEM SECTION */}
        <section className="py-20 lg:py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1535] text-balance">
                {t.problem.heading}
              </h2>
              <p className="text-base text-slate-600 leading-relaxed mt-4">
                {t.problem.subheading}
              </p>
            </div>

            <div className="mt-14 divide-y divide-slate-200 border-t border-b border-slate-200">
              {t.problem.items.map((item) => (
                <div
                  key={item.number}
                  className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-baseline"
                >
                  <div className="lg:col-span-1 font-mono text-sm font-semibold text-[#FF702E] tabular-nums">
                    {item.number}.
                  </div>
                  <div className="lg:col-span-4">
                    <h3 className="font-display text-lg font-semibold text-[#0B1535]">
                      {item.title}
                    </h3>
                  </div>
                  <div className="lg:col-span-4">
                    <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                  </div>
                  <div className="lg:col-span-3 lg:text-right">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#0B1535]">
                      {item.stat}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SOLUTION / FEATURES BENTO SECTION */}
        <section id="features" className="py-20 lg:py-24 bg-[#F6F8FB] border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1535] text-balance">
                {t.solution.heading}
              </h2>
              <p className="text-base text-slate-600 leading-relaxed mt-4">
                {t.solution.subheading}
              </p>
            </div>

            {/* Asymmetric Bento Grid */}
            <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Featured Wide Card: Loan Analyzer */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1535] text-white">
                      <Calculator className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">01 · IRR APR Engine</span>
                  </div>

                  <h3 className="font-display text-2xl font-bold text-[#0B1535] mt-6">
                    {t.solution.loanTitle}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-2.5 max-w-xl">
                    {t.solution.loanDesc}
                  </p>

                  {/* Embedded Real Comparison Visual */}
                  <div className="mt-7 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <div className="flex justify-between text-xs text-slate-600 mb-1.5">
                        <span>Advertised Interest Rate</span>
                        <span className="font-mono tabular-nums font-semibold text-[#0B1535]">
                          15.0%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#3675F5] rounded-full w-[60%]" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        Illustrative ₹1,00,000 · 12 months
                      </p>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-slate-600 mb-1.5">
                        <span>True IRR APR (after fees)</span>
                        <span className="font-mono tabular-nums font-semibold text-[#FF702E]">
                          22.6%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#FF702E] rounded-full w-[91%]" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        After ₹3,860 processing, GST &amp; insurance
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('loan')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.solution.openTool}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Right Card: E-commerce Cart Analyzer */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FF702E] text-white">
                      <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">02 · Fee-Leak Audit</span>
                  </div>

                  <h3 className="font-display text-2xl font-bold text-[#0B1535] mt-6">
                    {t.solution.cartTitle}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2.5">
                    {t.solution.cartDesc}
                  </p>

                  <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Item total</span>
                      <span className="font-mono tabular-nums text-[#0B1535]">₹420.00</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Small-cart + handling + delivery + surge</span>
                      <span className="font-mono tabular-nums text-[#0B1535]">+₹95.00</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>GST on fees (18%)</span>
                      <span className="font-mono tabular-nums text-[#0B1535]">+₹17.10</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-100 font-semibold text-sm">
                      <span className="text-[#0B1535]">Final bill (26.7% leak)</span>
                      <span className="font-mono tabular-nums text-[#FF702E]">₹532.10</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('cart')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.solution.openTool}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Full-Width Card: Insurance Policy Analyzer */}
              <div className="lg:col-span-12 bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#3675F5] text-white">
                      <FileSearch className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      03 · Configurable Clause Rule Engine
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0B1535] mt-5">
                    {t.solution.insuranceTitle}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-2.5">
                    {t.solution.insuranceDesc}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('insurance')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.solution.openTool}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-[#F6F8FB] border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Source-linked clause extract (illustrative)</span>
                    <span className="font-mono text-[#B91C1C] font-semibold">Weight 9 / 10</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed font-mono">
                    “If the Insured Person is admitted to a higher room category than 1% of Sum Insured, all associated medical expenses including surgeon and OT fees shall be reduced by a{' '}
                    <span className="clause-mark-high">proportionate deduction</span> in the same ratio.”
                  </p>
                  <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                    Detects: Pre-existing waiting periods · Non-disclosure · Room-rent caps · Proportionate deductions · Co-payment · Sub-limits · Claim deadlines · Exclusions · Restoration limits
                  </p>
                </div>
              </div>

              {/* Full-Width Card 04: General Terms & Conditions Analyzer */}
              <div className="lg:col-span-12 bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1535] text-[#FF702E]">
                      <FileText className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      04 · {t.common.geminiAssisted} · Text-Only
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0B1535] mt-5">
                    {t.solution.termsTitle}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-2.5">
                    {t.solution.termsDesc}
                  </p>
                  <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                    Scanned PDFs and screenshots are converted to text on your device with built-in English, Hindi, and Gujarati OCR, and personal details are masked automatically before analysis.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('terms')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1535] hover:bg-[#111F4A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.solution.openTool}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-[#F6F8FB] border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>General agreement scan (illustrative)</span>
                    <span className="font-mono text-[#B45309] font-semibold">Review Carefully</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed font-mono">
                    “Annual plan charges{' '}
                    <span className="clause-mark-moderate">renew automatically without prior refund</span>{' '}
                    unless cancelled in writing 30 days prior to the billing date.”
                  </p>
                  <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                    Reviews: Auto-renewals · Lock-in penalties · Unilateral changes · Arbitration · Liability waivers · Data sharing · Non-refundable fees
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS SECTION */}
        <section id="how-it-works" className="py-20 lg:py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1535] text-balance">
                {t.howItWorks.heading}
              </h2>
              <p className="text-base text-slate-600 leading-relaxed mt-3">
                {t.howItWorks.subheading}
              </p>
            </div>

            <div className="mt-14 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-8 border-t border-slate-200 pt-10">
              {t.howItWorks.steps.map((step) => (
                <div key={step.num} className="space-y-3">
                  <span className="font-mono text-sm font-semibold text-[#3675F5] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="font-display text-base font-semibold text-[#0B1535] leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* TRUST & ABOUT SECTION */}
        <section id="about" className="py-20 lg:py-24 bg-[#F6F8FB] border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-5 flex flex-col">
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#0B1535] h-72 sm:h-80 lg:h-full relative">
                  {!imgError ? (
                    <img
                      src={TRUST_IMAGE_SRC}
                      alt="Optical glass lens resting over a printed financial agreement"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#0B1535] text-white">
                      <Eye className="w-10 h-10 text-[#FF702E] mb-3" aria-hidden="true" />
                      <p className="font-display font-semibold text-lg">Loop Lens</p>
                      <p className="text-xs text-slate-300 mt-1">{t.tagline}</p>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1535]/90 via-[#0B1535]/40 to-transparent p-5">
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {t.sessionPrivacyShort}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
                <div>
                  <p className="text-xs font-medium text-[#3675F5]">{t.trust.subheading}</p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1535] text-balance mt-2">
                    {t.trust.heading}
                  </h2>
                  <p className="text-base text-slate-600 leading-relaxed mt-4">
                    {t.trust.aboutBody}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-slate-200">
                  {t.trust.pillars.map((pillar, idx) => {
                    const Icon = [Scale, FileSearch, Lock, CheckCircle2][idx] || CheckCircle2;
                    return (
                      <div key={pillar.title} className="space-y-2">
                        <div className="flex items-center gap-2 text-[#0B1535]">
                          <Icon className="w-4 h-4 text-[#FF702E] shrink-0" aria-hidden="true" />
                          <h3 className="font-display text-sm font-semibold">{pillar.title}</h3>
                        </div>
                        <p className="text-sm text-slate-600 leading-relaxed">{pillar.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="py-20 bg-[#0B1535] text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-balance">
              {t.finalCta.heading}
            </h2>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
              {t.finalCta.sub}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-[#FF702E] hover:bg-[#E85B1C] rounded-xl transition-colors cursor-pointer"
              >
                {t.finalCta.button}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <BrandLogo variant="light" onClick={() => scrollToSection('top')} />
              <p className="text-xs text-slate-500 mt-2">{t.tagline}</p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
              <button
                type="button"
                onClick={() => onNavigate('loan')}
                className="hover:text-[#0B1535] cursor-pointer"
              >
                {t.nav.loanAnalyzer}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('insurance')}
                className="hover:text-[#0B1535] cursor-pointer"
              >
                {t.nav.insuranceAnalyzer}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cart')}
                className="hover:text-[#0B1535] cursor-pointer"
              >
                {t.nav.cartAnalyzer}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('terms')}
                className="hover:text-[#0B1535] cursor-pointer"
              >
                {t.nav.termsAnalyzer}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="hover:text-[#0B1535] cursor-pointer"
              >
                {t.nav.settings}
              </button>
            </div>

            <LanguageSwitcher value={language} onChange={onLanguageChange} variant="light" />
          </div>

          <div className="pt-6 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs text-slate-500">
            <p className="max-w-3xl leading-relaxed">{t.disclaimer}</p>
            <p className="whitespace-nowrap shrink-0">© {new Date().getFullYear()} Loop Lens</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
