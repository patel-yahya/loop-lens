import type { CartInput, LoanInput, LocalDocumentReadResult } from '../types/analysis';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const SUPPORTED_DOC_ACCEPT = '.pdf,.txt,.csv,.png,.jpg,.jpeg,.webp';
export const OCR_LANGUAGES = 'eng+hin+guj' as const;

export interface DocumentReadProgress {
  stage: 'validating' | 'reading-text' | 'loading-ocr' | 'preprocessing' | 'ocr-page' | 'done';
  message: string;
  percent: number;
  currentPage?: number;
  totalPages?: number;
  textPagesDone?: number;
  ocrPagesDone?: number;
  ocrPagesTotal?: number;
}

export interface LocalExtractOptions {
  onProgress?: (progress: DocumentReadProgress) => void;
  signal?: AbortSignal;
}

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/csv',
]);

export function inferMimeType(file: File): string {
  if (file.type) {
    const t = file.type.toLowerCase();
    if (t === 'image/jpg') return 'image/jpeg';
    return t;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'text/plain';
  return '';
}

/**
 * Determines whether a PDF page's embedded text layer is missing, sparse,
 * or garbled—indicating a scanned image page or bad font encoding that needs OCR.
 */
function isLowQualityOrScannedPage(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;

  // Count meaningful Latin, digit, Devanagari (Hindi), and Gujarati characters
  const meaningfulMatches = trimmed.match(/[A-Za-z0-9\u0900-\u097F\u0A80-\u0AFF]/g);
  const meaningfulCount = meaningfulMatches ? meaningfulMatches.length : 0;
  if (meaningfulCount < 40) return true;

  // Detect replacement characters / broken font-encoding glyphs
  const replacementMatches = trimmed.match(/\uFFFD/g);
  const replacementCount = replacementMatches ? replacementMatches.length : 0;
  if (replacementCount > 2 || replacementCount / trimmed.length > 0.06) {
    return true;
  }

  // Detect Private Use Area garbage glyphs common in unmapped PDF fonts
  const puaMatches = trimmed.match(/[\uE000-\uF8FF]/g);
  const puaCount = puaMatches ? puaMatches.length : 0;
  if (puaCount / trimmed.length > 0.1) {
    return true;
  }

  // Detect fragmented/empty header-only pages (< 6 multi-character tokens)
  const words = trimmed.match(/[A-Za-z0-9\u0900-\u097F\u0A80-\u0AFF]{2,}/g);
  if (!words || words.length < 6) {
    return true;
  }

  return false;
}

/**
 * Enhances poorly scanned PDF pages and phone photos directly on an offscreen canvas:
 *  - Grayscale luminance conversion
 *  - Percentile (2%–98%) histogram contrast stretching for faded/shadowed scans
 *  - Mild 3x3 unsharp sharpening (preserves thin Devanagari/Gujarati vowel marks)
 */
function preprocessCanvasForOcr(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width === 0 || canvas.height === 0) return false;

  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const pixelCount = width * height;
  const gray = new Uint8ClampedArray(pixelCount);
  const hist = new Uint32Array(256);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    // Composite transparent backgrounds onto white
    const alpha = data[i + 3] / 255;
    const r = data[i] * alpha + 255 * (1 - alpha);
    const g = data[i + 1] * alpha + 255 * (1 - alpha);
    const b = data[i + 2] * alpha + 255 * (1 - alpha);
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    gray[p] = lum;
    hist[lum] += 1;
  }

  // Find 2nd and 98th percentile luminance for adaptive contrast stretch
  const lowTarget = Math.floor(pixelCount * 0.02);
  const highTarget = Math.floor(pixelCount * 0.98);
  let cumulative = 0;
  let minLum = 0;
  let maxLum = 255;

  for (let l = 0; l < 256; l += 1) {
    cumulative += hist[l];
    if (cumulative >= lowTarget) {
      minLum = l;
      break;
    }
  }
  cumulative = 0;
  for (let l = 255; l >= 0; l -= 1) {
    cumulative += hist[l];
    if (cumulative >= pixelCount - highTarget) {
      maxLum = l;
      break;
    }
  }

  const range = Math.max(16, maxLum - minLum);
  const stretched = new Uint8ClampedArray(pixelCount);
  for (let p = 0; p < pixelCount; p += 1) {
    let v = ((gray[p] - minLum) * 255) / range;
    // Gently pull very bright paper gray to clean white while keeping dark ink crisp
    if (v > 232) v = 255;
    stretched[p] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  }

  // Mild 3x3 sharpening kernel on grayscale buffer (amount = 0.4)
  const amount = 0.4;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      let val = stretched[idx];
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const blur =
          (stretched[idx - width] +
            stretched[idx + width] +
            stretched[idx - 1] +
            stretched[idx + 1] +
            stretched[idx] * 4) /
          8;
        val = Math.max(0, Math.min(255, Math.round(val + (val - blur) * amount)));
      }
      const o = idx * 4;
      data[o] = val;
      data[o + 1] = val;
      data[o + 2] = val;
      data[o + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

/**
 * Loads an image File directly into an offscreen HTMLCanvasElement inside the browser,
 * upscaling small screenshots cleanly for small fine print.
 */
async function loadImageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the uploaded image file.'));
      el.src = objectUrl;
    });

    const maxDim = 2600;
    const minTargetWidth = 1400;
    let scale = 1;
    if (img.naturalWidth < minTargetWidth) {
      scale = Math.min(2, minTargetWidth / Math.max(1, img.naturalWidth));
    }
    const longest = Math.max(img.naturalWidth * scale, img.naturalHeight * scale);
    if (longest > maxDim) {
      scale *= maxDim / longest;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas rendering is unavailable for local OCR.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/* ---------------- Lazy Reusable Trilingual OCR Worker ---------------- */

type TesseractWorker = import('tesseract.js').Worker;

let cachedWorker: TesseractWorker | null = null;
let cachedWorkerPromise: Promise<TesseractWorker> | null = null;
let activeLoggerCallback: ((status: string, progress: number) => void) | null = null;

async function terminateOcrWorker(): Promise<void> {
  const workerToClose = cachedWorker;
  cachedWorker = null;
  cachedWorkerPromise = null;
  activeLoggerCallback = null;
  if (workerToClose) {
    try {
      await workerToClose.terminate();
    } catch {
      // Ignore cleanup errors on aborted worker
    }
  }
}

async function getTrilingualOcrWorker(
  onLog: (status: string, progress: number) => void,
  signal?: AbortSignal,
): Promise<TesseractWorker> {
  if (signal?.aborted) {
    throw new DOMException('OCR cancelled', 'AbortError');
  }
  activeLoggerCallback = onLog;

  if (cachedWorker) {
    return cachedWorker;
  }

  if (!cachedWorkerPromise) {
    cachedWorkerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker(OCR_LANGUAGES, 1, {
        logger: (m) => {
          if (activeLoggerCallback && typeof m.status === 'string') {
            activeLoggerCallback(m.status, typeof m.progress === 'number' ? m.progress : 0);
          }
        },
      });
      cachedWorker = worker;
      return worker;
    })().catch((err) => {
      cachedWorkerPromise = null;
      cachedWorker = null;
      throw err;
    });
  }

  return cachedWorkerPromise;
}

function formatOcrInitMessage(status: string, progress: number): string {
  const pct = Math.round(progress * 100);
  if (status.includes('loading language traineddata')) {
    return `Loading local OCR models (English, Hindi & Gujarati — cached after first use)… ${pct}%`;
  }
  if (status.includes('initializing')) {
    return `Initializing on-device OCR engine… ${pct}%`;
  }
  if (status.includes('loading tesseract core')) {
    return `Loading local WebAssembly OCR runtime… ${pct}%`;
  }
  return `Preparing on-device OCR engine… ${pct}%`;
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * 100% on-device document-to-text extraction with conditional local trilingual OCR
 * (English + Hindi + Gujarati) for images and poorly scanned PDF pages.
 *
 * Raw files NEVER leave the browser and are never converted to API base64 payloads.
 */
export async function extractDocumentTextLocally(
  file: File,
  options: LocalExtractOptions = {},
): Promise<LocalDocumentReadResult> {
  const { onProgress, signal } = options;

  onProgress?.({
    stage: 'validating',
    message: `Checking ${file.name} locally…`,
    percent: 4,
  });

  if (file.size === 0) {
    throw new Error('The selected file is empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds the 10 MB limit. Please upload a smaller document or image.');
  }

  const mimeType = inferMimeType(file);
  if (!ALLOWED_MIMES.has(mimeType)) {
    throw new Error(
      'Unsupported file format. Please upload a PDF, TXT, CSV, PNG, JPEG, or WEBP file.',
    );
  }

  // 1. Plain TXT / CSV — instant UTF-8 read
  if (mimeType === 'text/plain' || mimeType === 'text/csv') {
    onProgress?.({
      stage: 'reading-text',
      message: 'Reading text file locally…',
      percent: 60,
    });
    const text = cleanExtractedText(await file.text());
    if (!text) {
      throw new Error('The uploaded text file contains no readable characters.');
    }
    onProgress?.({
      stage: 'done',
      message: 'Text extracted on your device.',
      percent: 100,
    });
    return {
      fileName: file.name,
      mimeType,
      text,
      totalPages: 1,
      textPagesCount: 1,
      ocrPagesCount: 0,
      usedOcr: false,
      ocrConfidence: null,
      lowConfidenceWarning: false,
      cancelled: false,
      ocrLanguages: OCR_LANGUAGES,
      preprocessed: false,
    };
  }

  // Helper to attach abort cancellation directly to worker termination
  let abortedDuringRun = false;
  const onAbort = () => {
    abortedDuringRun = true;
    void terminateOcrWorker();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    // 2. Image file (PNG / JPEG / WEBP) — Canvas preprocess + local trilingual OCR
    if (mimeType.startsWith('image/')) {
      onProgress?.({
        stage: 'preprocessing',
        message: 'Enhancing image contrast for accurate local OCR…',
        percent: 12,
        currentPage: 1,
        totalPages: 1,
        ocrPagesDone: 0,
        ocrPagesTotal: 1,
      });

      const canvas = await loadImageToCanvas(file);
      const preprocessed = preprocessCanvasForOcr(canvas);

      if (signal?.aborted) {
        canvas.width = 0;
        canvas.height = 0;
        return {
          fileName: file.name,
          mimeType,
          text: '',
          totalPages: 1,
          textPagesCount: 0,
          ocrPagesCount: 0,
          usedOcr: true,
          ocrConfidence: null,
          lowConfidenceWarning: false,
          cancelled: true,
          ocrLanguages: OCR_LANGUAGES,
          preprocessed,
        };
      }

      onProgress?.({
        stage: 'loading-ocr',
        message: 'Loading local OCR models (English, Hindi & Gujarati — cached after first use)…',
        percent: 22,
        currentPage: 1,
        totalPages: 1,
        ocrPagesDone: 0,
        ocrPagesTotal: 1,
      });

      let rawText = '';
      let confidence = 0;

      try {
        const worker = await getTrilingualOcrWorker((status, progress) => {
          if (abortedDuringRun) return;
          if (status === 'recognizing text') {
            onProgress?.({
              stage: 'ocr-page',
              message: `Running local OCR on image (EN + हिं + गु)… ${Math.round(progress * 100)}%`,
              percent: 35 + Math.round(progress * 62),
              currentPage: 1,
              totalPages: 1,
              ocrPagesDone: 0,
              ocrPagesTotal: 1,
            });
          } else {
            onProgress?.({
              stage: 'loading-ocr',
              message: formatOcrInitMessage(status, progress),
              percent: Math.min(34, 18 + Math.round(progress * 16)),
              currentPage: 1,
              totalPages: 1,
              ocrPagesDone: 0,
              ocrPagesTotal: 1,
            });
          }
        }, signal);

        const result = await worker.recognize(canvas);
        rawText = cleanExtractedText(result.data.text || '');
        confidence = Math.round(Number(result.data.confidence) || 0);
      } catch (err) {
        if (abortedDuringRun || signal?.aborted) {
          return {
            fileName: file.name,
            mimeType,
            text: '',
            totalPages: 1,
            textPagesCount: 0,
            ocrPagesCount: 0,
            usedOcr: true,
            ocrConfidence: null,
            lowConfidenceWarning: false,
            cancelled: true,
            ocrLanguages: OCR_LANGUAGES,
            preprocessed,
          };
        }
        const detail = err instanceof Error ? err.message : 'Unexpected OCR error.';
        throw new Error(
          `On-device OCR could not read this image (${detail.slice(0, 120)}). Try a sharper, better-lit photo or paste the text directly.`,
        );
      } finally {
        activeLoggerCallback = null;
        canvas.width = 0;
        canvas.height = 0;
      }

      if (!rawText) {
        throw new Error(
          'No readable text was detected in this image by local OCR. Try a clearer photo or paste the text directly.',
        );
      }

      onProgress?.({
        stage: 'done',
        message: 'Image text extracted on your device.',
        percent: 100,
        currentPage: 1,
        totalPages: 1,
        ocrPagesDone: 1,
        ocrPagesTotal: 1,
      });

      return {
        fileName: file.name,
        mimeType,
        text: rawText,
        totalPages: 1,
        textPagesCount: 0,
        ocrPagesCount: 1,
        usedOcr: true,
        ocrConfidence: confidence,
        lowConfidenceWarning: confidence < 60,
        cancelled: false,
        ocrLanguages: OCR_LANGUAGES,
        preprocessed,
      };
    }

    // 3. PDF file — page-by-page embedded text check + OCR ONLY for low-text / scanned pages
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();

    const arrayBuffer = await file.arrayBuffer();
    let pdf: import('pdfjs-dist').PDFDocumentProxy;
    try {
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
      pdf = await loadingTask.promise;
    } catch {
      throw new Error(
        'Could not open this PDF locally (it may be password-protected or corrupted). Unlock the PDF or paste the text directly—Loop Lens never uploads raw PDF files.',
      );
    }

    const totalPages = pdf.numPages;
    const pageTexts: string[] = new Array(totalPages).fill('');
    const scannedPageNumbers: number[] = [];
    let textPagesCount = 0;

    // Pass 1: fast selectable-text check across all pages
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      if (signal?.aborted || abortedDuringRun) {
        break;
      }
      onProgress?.({
        stage: 'reading-text',
        message: `Inspecting PDF page ${pageNum} of ${totalPages} locally…`,
        percent: Math.min(28, 6 + Math.round((pageNum / totalPages) * 22)),
        currentPage: pageNum,
        totalPages,
        textPagesDone: textPagesCount,
      });

      try {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const chunks: string[] = [];
        let lastY: number | null = null;

        for (const item of content.items) {
          if (!('str' in item)) continue;
          const str = item.str;
          const transform = 'transform' in item ? item.transform : undefined;
          const y = Array.isArray(transform) && typeof transform[5] === 'number' ? transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
            chunks.push('\n');
          } else if (chunks.length > 0 && !chunks[chunks.length - 1].endsWith('\n')) {
            chunks.push(' ');
          }
          chunks.push(str);
          if ('hasEOL' in item && item.hasEOL) {
            chunks.push('\n');
          }
          if (y !== null) lastY = y;
        }

        const pageText = cleanExtractedText(chunks.join(''));
        if (isLowQualityOrScannedPage(pageText)) {
          scannedPageNumbers.push(pageNum);
          // Keep whatever tiny snippet existed as a fallback if user cancels before OCR reaches this page
          pageTexts[pageNum - 1] = pageText;
        } else {
          pageTexts[pageNum - 1] = pageText;
          textPagesCount += 1;
        }
      } catch {
        scannedPageNumbers.push(pageNum);
      }
    }

    let ocrPagesCount = 0;
    let confidenceSum = 0;
    let preprocessedAny = false;
    let cancelled = Boolean(signal?.aborted || abortedDuringRun);

    // Pass 2: run local trilingual OCR ONLY on flagged low-text / scanned pages
    if (!cancelled && scannedPageNumbers.length > 0) {
      const ocrTotal = scannedPageNumbers.length;
      onProgress?.({
        stage: 'loading-ocr',
        message: `Found ${ocrTotal} scanned ${ocrTotal === 1 ? 'page' : 'pages'}. Loading local OCR (EN + हिं + गु)…`,
        percent: 30,
        totalPages,
        textPagesDone: textPagesCount,
        ocrPagesDone: 0,
        ocrPagesTotal: ocrTotal,
      });

      try {
        const worker = await getTrilingualOcrWorker((status, progress) => {
          if (abortedDuringRun) return;
          if (status !== 'recognizing text') {
            onProgress?.({
              stage: 'loading-ocr',
              message: formatOcrInitMessage(status, progress),
              percent: Math.min(38, 30 + Math.round(progress * 8)),
              totalPages,
              textPagesDone: textPagesCount,
              ocrPagesDone: ocrPagesCount,
              ocrPagesTotal: ocrTotal,
            });
          }
        }, signal);

        for (let idx = 0; idx < scannedPageNumbers.length; idx += 1) {
          if (signal?.aborted || abortedDuringRun) {
            cancelled = true;
            break;
          }
          const pageNum = scannedPageNumbers[idx];
          const basePct = 38 + Math.round((idx / ocrTotal) * 60);
          const spanPct = Math.max(1, Math.round(60 / ocrTotal));

          onProgress?.({
            stage: 'preprocessing',
            message: `Rendering & enhancing scanned page ${pageNum} of ${totalPages} (${idx + 1}/${ocrTotal})…`,
            percent: basePct,
            currentPage: pageNum,
            totalPages,
            textPagesDone: textPagesCount,
            ocrPagesDone: ocrPagesCount,
            ocrPagesTotal: ocrTotal,
          });

          const page = await pdf.getPage(pageNum);
          const unscaled = page.getViewport({ scale: 1 });
          const maxDim = 2400;
          let scale = 2.2;
          const longest = Math.max(unscaled.width * scale, unscaled.height * scale);
          if (longest > maxDim) {
            scale = maxDim / Math.max(1, Math.max(unscaled.width, unscaled.height));
          }
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Browser canvas rendering is unavailable for local OCR.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          try {
            await page.render({ canvasContext: ctx, viewport, canvas }).promise;
            if (preprocessCanvasForOcr(canvas)) {
              preprocessedAny = true;
            }

            if (signal?.aborted || abortedDuringRun) {
              cancelled = true;
              break;
            }

            activeLoggerCallback = (status, progress) => {
              if (abortedDuringRun) return;
              if (status === 'recognizing text') {
                onProgress?.({
                  stage: 'ocr-page',
                  message: `Running local OCR on page ${pageNum} of ${totalPages} (${idx + 1}/${ocrTotal}) · ${Math.round(progress * 100)}%`,
                  percent: Math.min(98, basePct + Math.round(progress * spanPct)),
                  currentPage: pageNum,
                  totalPages,
                  textPagesDone: textPagesCount,
                  ocrPagesDone: ocrPagesCount,
                  ocrPagesTotal: ocrTotal,
                });
              }
            };

            const res = await worker.recognize(canvas);
            const ocrText = cleanExtractedText(res.data.text || '');
            const conf = Number(res.data.confidence) || 0;
            if (ocrText.length > pageTexts[pageNum - 1].length) {
              pageTexts[pageNum - 1] = ocrText;
            }
            ocrPagesCount += 1;
            confidenceSum += conf;
          } finally {
            canvas.width = 0;
            canvas.height = 0;
          }
        }
      } catch (err) {
        if (abortedDuringRun || signal?.aborted) {
          cancelled = true;
        } else {
          // If we already got usable embedded text from other pages, rethrow only when nothing extracted
          const existingText = pageTexts.filter(Boolean).join('\n\n').trim();
          if (!existingText) {
            const detail = err instanceof Error ? err.message : 'Unexpected OCR error.';
            throw new Error(
              `On-device OCR could not read scanned pages (${detail.slice(0, 120)}). Try pasting the text directly.`,
            );
          }
        }
      } finally {
        activeLoggerCallback = null;
      }
    }

    const formattedPages = pageTexts
      .map((txt, idx) => {
        const cleaned = txt.trim();
        if (!cleaned) return '';
        return totalPages > 1 ? `--- Page ${idx + 1} ---\n${cleaned}` : cleaned;
      })
      .filter(Boolean);

    const combined = formattedPages.join('\n\n').trim();

    if (!combined && !cancelled) {
      throw new Error(
        'No readable text could be extracted from this PDF locally. The pages may be blank or heavily blurred.',
      );
    }

    const avgConfidence =
      ocrPagesCount > 0 ? Math.round(confidenceSum / ocrPagesCount) : null;

    onProgress?.({
      stage: 'done',
      message: cancelled
        ? 'OCR cancelled. Keeping text already extracted on your device.'
        : 'Document converted to plain text on your device.',
      percent: 100,
      totalPages,
      textPagesDone: textPagesCount,
      ocrPagesDone: ocrPagesCount,
      ocrPagesTotal: scannedPageNumbers.length,
    });

    return {
      fileName: file.name,
      mimeType,
      text: combined,
      totalPages,
      textPagesCount,
      ocrPagesCount,
      usedOcr: ocrPagesCount > 0,
      ocrConfidence: avgConfidence,
      lowConfidenceWarning: avgConfidence !== null && avgConfidence < 60,
      cancelled,
      ocrLanguages: OCR_LANGUAGES,
      preprocessed: preprocessedAny,
    };
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

/* ---------------- Deterministic Regex & CSV Parsers ---------------- */

function parseNumberToken(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '').replace(/[₹$rs.\s]/gi, '').trim();
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export interface ExtractedKfsFields {
  partial: Partial<LoanInput>;
  foundFields: Array<{ field: string; value: string; snippet: string }>;
  missingFields: string[];
}

/**
 * Deterministic regex extraction from a Key Fact Statement (KFS) plain text.
 * Only reports fields explicitly matched in the extracted text — never guesses missing fields.
 */
export function extractLoanFieldsFromText(text: string): ExtractedKfsFields {
  const normalized = text.replace(/\s+/g, ' ');
  const partial: Partial<LoanInput> = {};
  const foundFields: Array<{ field: string; value: string; snippet: string }> = [];

  const capture = (
    regex: RegExp,
    fieldLabel: string,
    handler: (match: RegExpMatchArray) => string | null,
  ) => {
    const match = normalized.match(regex);
    if (match) {
      const displayVal = handler(match);
      if (displayVal !== null) {
        foundFields.push({
          field: fieldLabel,
          value: displayVal,
          snippet: match[0].trim().slice(0, 90),
        });
      }
    }
  };

  capture(
    /(?:loan|sanctioned|principal)\s*(?:amount|sum)?\s*[:\-–=]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    'Loan Amount',
    (m) => {
      const v = parseNumberToken(m[1]);
      if (v && v >= 1000) {
        partial.loanAmount = v;
        return `₹${v.toLocaleString('en-IN')}`;
      }
      return null;
    },
  );

  capture(
    /(?:interest\s*rate|rate\s*of\s*interest|roi|advertised\s*rate)\s*[:\-–=]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*%/i,
    'Advertised Rate',
    (m) => {
      const v = parseNumberToken(m[1]);
      if (v !== null && v > 0 && v <= 60) {
        partial.advertisedRate = v;
        return `${v}% p.a.`;
      }
      return null;
    },
  );

  capture(
    /(?:tenure|duration|repayment\s*period|loan\s*term)\s*[:\-–=]?\s*(\d{1,3})\s*(months?|yrs?|years?)/i,
    'Duration',
    (m) => {
      const v = parseNumberToken(m[1]);
      if (v && v > 0) {
        const isYears = /^y/i.test(m[2]);
        const months = isYears ? Math.round(v * 12) : Math.round(v);
        if (months >= 1 && months <= 360) {
          partial.durationMonths = months;
          return `${months} months`;
        }
      }
      return null;
    },
  );

  const procPct = normalized.match(
    /processing\s*(?:fee|charges?)\s*[:\-–=]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*%/i,
  );
  if (procPct) {
    const v = parseNumberToken(procPct[1]);
    if (v !== null && v <= 20) {
      partial.processingFeeMode = 'percent';
      partial.processingFeeValue = v;
      foundFields.push({
        field: 'Processing Fee',
        value: `${v}%`,
        snippet: procPct[0].trim().slice(0, 90),
      });
    }
  } else {
    capture(
      /processing\s*(?:fee|charges?)\s*[:\-–=]?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
      'Processing Fee',
      (m) => {
        const v = parseNumberToken(m[1]);
        if (v !== null) {
          partial.processingFeeMode = 'flat';
          partial.processingFeeValue = v;
          return `₹${v.toLocaleString('en-IN')}`;
        }
        return null;
      },
    );
  }

  capture(
    /gst(?:\s*on\s*processing(?:\s*fee)?)?\s*[:\-–=@]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*%/i,
    'GST Rate',
    (m) => {
      const v = parseNumberToken(m[1]);
      if (v !== null && v <= 30) {
        partial.gstRateOnProcessing = v;
        return `${v}%`;
      }
      return null;
    },
  );

  capture(
    /(?:insurance|credit\s*shield|loan\s*protection)\s*(?:fee|charge|premium|add[- ]?on)?\s*[:\-–=]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    'Insurance Add-on',
    (m) => {
      const v = parseNumberToken(m[1]);
      if (v !== null && v < 1000000) {
        partial.insuranceAddon = v;
        return `₹${v.toLocaleString('en-IN')}`;
      }
      return null;
    },
  );

  capture(
    /(?:monthly\s*emi|emi|equated\s*monthly\s*instalment)\s*[:\-–=]?\s*(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    'Monthly EMI',
    (m) => {
      const v = parseNumberToken(m[1]);
      if (v && v > 0) {
        partial.customMonthlyEmi = v;
        return `₹${v.toLocaleString('en-IN')}`;
      }
      return null;
    },
  );

  const missingFields: string[] = [];
  if (partial.loanAmount === undefined) missingFields.push('Loan Amount');
  if (partial.advertisedRate === undefined) missingFields.push('Advertised Rate (%)');
  if (partial.durationMonths === undefined) missingFields.push('Loan Duration (months)');
  if (partial.processingFeeValue === undefined) missingFields.push('Processing Fee');
  if (partial.insuranceAddon === undefined) missingFields.push('Insurance Add-on');

  return { partial, foundFields, missingFields };
}

export interface ParsedCartResult {
  partial: Partial<CartInput>;
  matchedRows: Array<{ label: string; amount: number; mappedTo: string }>;
}

/**
 * Deterministic CSV or plain-text checkout summary parser for the Cart Analyzer.
 */
export function parseCartTextOrCsv(raw: string): ParsedCartResult {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const partial: Partial<CartInput> = {};
  const matchedRows: Array<{ label: string; amount: number; mappedTo: string }> = [];

  for (const line of lines) {
    if (/^(charge|item|label|field|fee_type|description)[,;\t]/i.test(line) && !/\d/.test(line)) {
      continue;
    }

    let label = '';
    let amountStr = '';

    if (line.includes(',')) {
      const parts = line.split(',');
      label = parts[0].replace(/^"|"$/g, '').trim();
      amountStr = parts.slice(1).join('').replace(/^"|"$/g, '').trim();
    } else if (line.includes('\t')) {
      const parts = line.split('\t');
      label = parts[0].trim();
      amountStr = parts[parts.length - 1].trim();
    } else {
      const m = line.match(/^(.+?)[:\-–=\s]+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)\s*$/i);
      if (m) {
        label = m[1].trim();
        amountStr = m[2].trim();
      }
    }

    const amount = parseNumberToken(amountStr);
    if (!label || amount === null) continue;

    const lower = label.toLowerCase().replace(/[_-]+/g, ' ');
    if (/(grand\s*total|final\s*bill|to\s*pay|amount\s*payable|net\s*payable)/i.test(lower)) {
      continue;
    }

    if (/(item\s*total|subtotal|basket\s*total|cart\s*value|product\s*total|mrp\s*total)/i.test(lower)) {
      partial.itemTotal = amount;
      matchedRows.push({ label, amount, mappedTo: 'Item Total' });
    } else if (/small\s*cart|low\s*cart|minimum\s*order/i.test(lower)) {
      partial.smallCartFee = (partial.smallCartFee ?? 0) + amount;
      matchedRows.push({ label, amount, mappedTo: 'Small-Cart Fee' });
    } else if (/handling|platform|convenience/i.test(lower)) {
      partial.handlingFee = (partial.handlingFee ?? 0) + amount;
      matchedRows.push({ label, amount, mappedTo: 'Handling Fee' });
    } else if (/delivery|shipping|rider|partner\s*fee/i.test(lower)) {
      partial.deliveryFee = (partial.deliveryFee ?? 0) + amount;
      matchedRows.push({ label, amount, mappedTo: 'Delivery Fee' });
    } else if (/surge|rain|peak|high\s*demand|late\s*night/i.test(lower)) {
      partial.surgeFee = (partial.surgeFee ?? 0) + amount;
      matchedRows.push({ label, amount, mappedTo: 'Surge / Rain Fee' });
    } else if (/gst|tax|cgst|sgst/i.test(lower)) {
      partial.gstAutoMode = false;
      partial.manualGstAmount = (partial.manualGstAmount ?? 0) + amount;
      matchedRows.push({ label, amount, mappedTo: 'GST on Fees' });
    } else if (/fee|charge|pack|bag|cod|priority|tip|other/i.test(lower)) {
      partial.otherFees = (partial.otherFees ?? 0) + amount;
      matchedRows.push({ label, amount, mappedTo: 'Other Charges' });
    }
  }

  return { partial, matchedRows };
}
