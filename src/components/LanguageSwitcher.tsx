import type { Language } from '../types/analysis';

interface LanguageSwitcherProps {
  value: Language;
  onChange: (lang: Language) => void;
  variant?: 'light' | 'dark';
  compact?: boolean;
}

const OPTIONS: Array<{ code: Language; short: string; full: string }> = [
  { code: 'en', short: 'EN', full: 'English' },
  { code: 'hi', short: 'हिं', full: 'हिन्दी' },
  { code: 'gu', short: 'ગુ', full: 'ગુજરાતી' },
];

export function LanguageSwitcher({
  value,
  onChange,
  variant = 'light',
  compact = false,
}: LanguageSwitcherProps) {
  const wrapperClass =
    variant === 'dark'
      ? 'bg-white/10 border border-white/15'
      : 'bg-slate-100 border border-slate-200/80';

  return (
    <div
      role="group"
      aria-label="Select language"
      className={`inline-flex items-center p-0.5 rounded-lg ${wrapperClass} shrink-0`}
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.code;
        const activeClass =
          variant === 'dark'
            ? 'bg-white text-[#0B1535] shadow-xs'
            : 'bg-white text-[#0B1535] shadow-xs';
        const inactiveClass =
          variant === 'dark'
            ? 'text-slate-300 hover:text-white'
            : 'text-slate-600 hover:text-[#0B1535]';

        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => onChange(opt.code)}
            aria-pressed={active}
            title={opt.full}
            className={`${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
            } font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              active ? activeClass : inactiveClass
            }`}
          >
            {compact ? opt.short : opt.full}
          </button>
        );
      })}
    </div>
  );
}
