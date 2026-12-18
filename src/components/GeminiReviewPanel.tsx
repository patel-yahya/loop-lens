import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { DecisionVerdict, GeminiModuleReview, Language } from '../types/analysis';
import { getTranslations } from '../i18n/translations';
import { SeverityIndicator } from './AnalysisResultsShell';

interface GeminiReviewPanelProps {
  language: Language;
  review: GeminiModuleReview | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  maskedCountHint?: number;
}

const VERDICT_STYLES: Record<
  DecisionVerdict,
  { bg: string; border: string; text: string; Icon: typeof CheckCircle2 }
> = {
  proceed: {
    bg: 'bg-[#F0FDF4]',
    border: 'border-[#BBF7D0]',
    text: 'text-[#15803D]',
    Icon: CheckCircle2,
  },
  review: {
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#FDE68A]',
    text: 'text-[#B45309]',
    Icon: AlertTriangle,
  },
  caution: {
    bg: 'bg-[#FEF2F2]',
    border: 'border-[#FECACA]',
    text: 'text-[#B91C1C]',
    Icon: ShieldAlert,
  },
};

export function GeminiReviewPanel({
  language,
  review,
  loading,
  error,
  onRetry,
  maskedCountHint,
}: GeminiReviewPanelProps) {
  const t = getTranslations(language);

  const heading =
    language === 'hi'
      ? 'अतिरिक्त दस्तावेज़ व निर्णय समीक्षा'
      : language === 'gu'
        ? 'વધારાની દસ્તાવેજ અને નિર્ણય સમીક્ષા'
        : 'Supplementary Clause & Decision Review';

  const maskedTotal =
    typeof review?.maskedItemsCount === 'number'
      ? review.maskedItemsCount
      : maskedCountHint ?? 0;

  return (
    <section
      aria-label={heading}
      className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5"
    >
      {/* Header row with explicit, quiet unboxed Gemini assisted attribution */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-[#3675F5]">{t.common.geminiAssisted}</span>
            <span aria-hidden="true">·</span>
            <span>Text-only review</span>
            {maskedTotal > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#15803D]">
                  {maskedTotal} personal {maskedTotal === 1 ? 'detail' : 'details'} masked
                </span>
              </>
            )}
          </div>
          <h3 className="font-display text-lg font-semibold text-[#0B1535] mt-1">{heading}</h3>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          {language === 'hi' ? 'पुनः जाँचें' : language === 'gu' ? 'ફરી તપાસો' : 'Refresh'}
        </button>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="py-4 space-y-4">
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <Loader2 className="w-4 h-4 text-[#3675F5] animate-spin shrink-0" aria-hidden="true" />
            <span>
              {language === 'hi'
                ? 'सटीक गणना तैयार है · मास्क किए गए टेक्स्ट पर Gemini assisted समीक्षा चल रही है…'
                : language === 'gu'
                  ? 'ચોક્કસ ગણતરી તૈયાર છે · માસ્ક કરેલા ટેક્સ્ટ પર Gemini assisted સમીક્ષા ચાલી રહી છે…'
                  : 'Deterministic results ready · Loading Gemini assisted review from masked plain text…'}
            </span>
          </div>
          <div className="space-y-2.5 animate-pulse">
            <div className="h-4 bg-slate-100 rounded-md w-2/5" />
            <div className="h-3 bg-slate-100 rounded-md w-full" />
            <div className="h-3 bg-slate-100 rounded-md w-5/6" />
          </div>
        </div>
      )}

      {/* Error state — transparent propagation, never fabricated */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#991B1B] leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Gemini assisted review unavailable</p>
              <p className="mt-0.5">{error}</p>
              <p className="mt-1 text-[#7F1D1D]/80">
                Your deterministic local calculations above remain complete and downloadable.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-medium text-[#991B1B] bg-white border border-[#FECACA] hover:bg-[#FEE2E2]/50 rounded-lg cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Retry
          </button>
        </div>
      )}

      {/* Populated Gemini assisted review */}
      {!loading && !error && review && (
        <div className="space-y-6">
          {/* Verdict + plain-language summary */}
          {(() => {
            const style = VERDICT_STYLES[review.verdict] ?? VERDICT_STYLES.review;
            const VerdictIcon = style.Icon;
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${style.bg} ${style.border} ${style.text} whitespace-nowrap shrink-0`}
                  >
                    <VerdictIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    {review.verdictLabel}
                  </span>
                  <span className="text-xs text-slate-400">
                    Grounded in deterministic figures &amp; masked source text
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{review.summary}</p>
              </div>
            );
          })()}

          {/* Additional Red Flags (beyond deterministic rules) */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#0B1535]">
                {language === 'hi'
                  ? 'अतिरिक्त पहचाने गए जोखिम / शर्तें'
                  : language === 'gu'
                    ? 'વધારાના ઓળખાયેલા જોખમો / શરતો'
                    : 'Additional Findings Beyond Local Rules'}
              </h4>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {review.additionalRedFlags.length}{' '}
                {review.additionalRedFlags.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {review.additionalRedFlags.length === 0 ? (
              <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                <span>
                  No additional hidden clauses were spotted beyond the deterministic audit above.
                </span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {review.additionalRedFlags.map((flag) => (
                  <div key={flag.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityIndicator severity={flag.severity} language={language} />
                      <span className="text-sm font-semibold text-[#0B1535]">{flag.title}</span>
                      <span className="text-[11px] text-slate-400">· {t.common.geminiAssisted}</span>
                    </div>
                    {flag.quote && (
                      <blockquote className="text-xs font-mono text-slate-700 bg-[#F6F8FB] border border-slate-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                        “{flag.quote}”
                      </blockquote>
                    )}
                    <p className="text-sm text-slate-600 leading-relaxed">{flag.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recommendations & Questions to Ask */}
          {(review.recommendations.length > 0 || review.questionsToAsk.length > 0) && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-6">
              {review.recommendations.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-[#0B1535]">
                    {language === 'hi'
                      ? 'अतिरिक्त सुझाव'
                      : language === 'gu'
                        ? 'વધારાના સૂચનો'
                        : 'Additional Suggestions'}
                  </h4>
                  <ul className="space-y-2.5">
                    {review.recommendations.map((rec) => (
                      <li key={rec.id} className="text-xs text-slate-600 leading-relaxed">
                        <span className="font-semibold text-[#0B1535]">{rec.title}: </span>
                        {rec.detail}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {review.questionsToAsk.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-[#0B1535]">
                    {language === 'hi'
                      ? 'पूछने योग्य अतिरिक्त प्रश्न'
                      : language === 'gu'
                        ? 'પૂછવા જેવા વધારાના પ્રશ્નો'
                        : 'Extra Questions to Ask'}
                  </h4>
                  <ul className="space-y-2">
                    {review.questionsToAsk.map((q, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                        <span className="font-mono text-[#3675F5] shrink-0 mt-0.5">
                          {idx + 1}.
                        </span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            Original documents remain strictly in your browser. Only locally extracted, personal-data-masked plain text was analyzed transiently. Deterministic math above is never altered.
          </p>
        </div>
      )}
    </section>
  );
}
