import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { LocalDocumentReadResult, PiiRedactionResult } from '../types/analysis';
import type { DocumentReadProgress } from '../utils/documentParser';

interface DocumentIngestionBannerProps {
  progress: DocumentReadProgress | null;
  onCancel?: () => void;
  readResult: LocalDocumentReadResult | null;
  redaction: PiiRedactionResult | null;
  geminiExtracting?: boolean;
  geminiNote?: string | null;
  onClear?: () => void;
}

export function DocumentIngestionBanner({
  progress,
  onCancel,
  readResult,
  redaction,
  geminiExtracting = false,
  geminiNote,
  onClear,
}: DocumentIngestionBannerProps) {
  const [showMasked, setShowMasked] = useState(false);

  if (!progress && !readResult && !geminiExtracting && !geminiNote && (!redaction || redaction.totalMasked === 0)) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {/* Live on-device PDF / OCR extraction progress with Cancel control */}
      {progress && (
        <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0B1535] min-w-0">
              <Loader2 className="w-3.5 h-3.5 text-[#3675F5] animate-spin shrink-0" aria-hidden="true" />
              <span className="truncate">{progress.message}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {progress.percent}%
              </span>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel OCR
                </button>
              )}
            </div>
          </div>

          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#3675F5] rounded-full transition-all duration-200"
              style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3" aria-hidden="true" />
              Running 100% on your device · Raw file never uploaded
            </span>
            {typeof progress.totalPages === 'number' && progress.totalPages > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {progress.textPagesDone ?? 0} text · {progress.ocrPagesDone ?? 0}
                  {typeof progress.ocrPagesTotal === 'number' ? `/${progress.ocrPagesTotal}` : ''} OCR
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Gemini text-only field parsing indicator */}
      {!progress && geminiExtracting && (
        <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-700">
          <Loader2 className="w-3.5 h-3.5 text-[#3675F5] animate-spin shrink-0" aria-hidden="true" />
          <span>
            Parsing masked plain text for structured fields ·{' '}
            <span className="text-[#3675F5] font-medium">Gemini assisted</span>
          </span>
        </div>
      )}

      {/* Completed on-device extraction + automatic PII masking summary */}
      {!progress && (readResult || (redaction && redaction.totalMasked > 0)) && (
        <div className="rounded-xl bg-[#F6F8FB] border border-slate-200 px-4 py-3 space-y-2 text-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              {readResult && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#0B1535]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
                  <span className="font-medium truncate max-w-[240px]">{readResult.fileName}</span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-600">
                    {readResult.usedOcr ? 'Local OCR (EN + हिं + गु)' : 'Local text extraction'}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {readResult.totalPages === 1
                      ? '1 page'
                      : `${readResult.textPagesCount} text, ${readResult.ocrPagesCount} OCR of ${readResult.totalPages} pages`}
                  </span>
                  {readResult.ocrConfidence !== null && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums font-medium ${
                          readResult.lowConfidenceWarning ? 'text-[#B45309]' : 'text-[#15803D]'
                        }`}
                      >
                        {readResult.ocrConfidence}% confidence
                      </span>
                    </>
                  )}
                  {readResult.cancelled && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-[#B45309] font-medium">Cancelled (partial text kept)</span>
                    </>
                  )}
                </div>
              )}

              {/* PII redaction line */}
              {redaction && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
                  {redaction.totalMasked > 0 ? (
                    <>
                      <span className="font-medium text-[#15803D] font-mono tabular-nums">
                        {redaction.totalMasked} personal{' '}
                        {redaction.totalMasked === 1 ? 'detail' : 'details'} auto-masked
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span>
                        {redaction.counts.map((c) => `${c.count} ${c.label}`).join(' · ')}
                      </span>
                    </>
                  ) : (
                    <span>Raw file stayed on device · Text-only PII mask active</span>
                  )}
                  {redaction.sanitizedText.trim().length > 0 && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setShowMasked((v) => !v)}
                        className="inline-flex items-center gap-1 font-medium text-[#3675F5] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {showMasked ? (
                          <>
                            <EyeOff className="w-3 h-3" aria-hidden="true" />
                            Hide masked text
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" aria-hidden="true" />
                            Inspect masked text
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>
              )}

              {geminiNote && (
                <p className="text-[11px] text-slate-600 leading-relaxed pt-0.5">
                  <span className="font-medium text-[#3675F5]">Gemini assisted:</span> {geminiNote}
                </p>
              )}
            </div>

            {onClear && readResult && (
              <button
                type="button"
                onClick={onClear}
                aria-label="Clear uploaded document summary"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {readResult?.lowConfidenceWarning && (
            <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex items-start gap-2 text-[11px] text-[#92400E]">
              <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Poor scan clarity detected ({readResult.ocrConfidence}% OCR confidence). Contrast
                enhancement was applied automatically—please verify key numbers before submitting.
              </span>
            </div>
          )}

          {showMasked && redaction && (
            <div className="pt-2 border-t border-slate-200 space-y-1">
              <p className="text-[11px] text-slate-500">
                Exact plain text permitted to reach the API (sensitive details replaced with
                <span className="font-mono"> [..._REDACTED]</span>):
              </p>
              <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg p-3 leading-relaxed">
                {redaction.sanitizedText.slice(0, 8000)}
                {redaction.sanitizedText.length > 8000
                  ? `\n\n… (${(redaction.sanitizedText.length - 8000).toLocaleString()} more characters)`
                  : ''}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
