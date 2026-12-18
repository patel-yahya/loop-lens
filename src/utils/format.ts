import type { Language, Severity } from '../types/analysis';

/**
 * Format currency using the Indian numbering system (e.g. ₹1,00,000 or ₹532.10).
 */
export function formatINR(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '₹0';
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return `${value < 0 ? '-' : ''}₹${formatted}`;
}

export function formatINRAuto(value: number): string {
  const hasCents = Math.abs(value - Math.round(value)) > 0.004;
  return formatINR(value, hasCents ? 2 : 0);
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${value.toFixed(decimals)}%`;
}

export function formatShortDate(iso: string, language: Language = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const locale = language === 'hi' ? 'hi-IN' : language === 'gu' ? 'gu-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getSeverityColors(severity: Severity): {
  text: string;
  bgSubtle: string;
  border: string;
  hex: string;
  barClass: string;
} {
  switch (severity) {
    case 'high':
      return {
        text: 'text-[#B91C1C]',
        bgSubtle: 'bg-[#FEF2F2]',
        border: 'border-[#FECACA]',
        hex: '#DC2626',
        barClass: 'bg-[#DC2626]',
      };
    case 'moderate':
      return {
        text: 'text-[#B45309]',
        bgSubtle: 'bg-[#FFFBEB]',
        border: 'border-[#FDE68A]',
        hex: '#D97706',
        barClass: 'bg-[#D97706]',
      };
    case 'low':
    default:
      return {
        text: 'text-[#15803D]',
        bgSubtle: 'bg-[#F0FDF4]',
        border: 'border-[#BBF7D0]',
        hex: '#16A34A',
        barClass: 'bg-[#16A34A]',
      };
  }
}

export function getSeverityLabel(severity: Severity, language: Language): string {
  const map: Record<Severity, Record<Language, string>> = {
    low: { en: 'Low Risk', hi: 'कम जोखिम', gu: 'ઓછું જોખમ' },
    moderate: { en: 'Moderate Risk', hi: 'मध्यम जोखिम', gu: 'મધ્યમ જોખમ' },
    high: { en: 'High Risk', hi: 'उच्च जोखिम', gu: 'ઊંચું જોખમ' },
  };
  return map[severity][language];
}
