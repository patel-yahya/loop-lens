import type {
  GeminiCartExtraction,
  GeminiLoanExtraction,
  GeminiModuleReview,
  Language,
  PiiRedactionResult,
  TermsAnalysisResult,
  TermsInput,
} from '../types/analysis';
import { maskPiiInObject, maskPiiInText } from './piiMasker';

const BINARY_DATA_URI_RE =
  /data:(?:image\/[a-z0-9.+-]+|application\/pdf|application\/octet-stream)\s*(?:;[^,\s]+)*,/i;

function assertClientTextOnly(text: string): void {
  if (BINARY_DATA_URI_RE.test(text) || /^\s*%PDF-\d\.\d/.test(text)) {
    throw new Error(
      'Blocked non-text document payload. Loop Lens only transmits plain, masked text to the API.',
    );
  }
}

async function postTextOnlyJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the Loop Lens server. Please check that the server is running.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    const serverMsg =
      data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Server returned status ${response.status}.`;
    throw new Error(serverMsg);
  }

  return data as T;
}

/**
 * Extracts Loan KFS fields from LOCALLY extracted plain text.
 * Automatically masks sensitive personal data before transmission.
 */
export async function extractLoanWithGemini(params: {
  text: string;
  language: Language;
}): Promise<{ data: GeminiLoanExtraction; redaction: PiiRedactionResult }> {
  assertClientTextOnly(params.text);
  const redaction = maskPiiInText(params.text);
  const res = await postTextOnlyJson<{ mode: 'loan'; data: GeminiLoanExtraction }>(
    '/api/gemini/extract-document',
    {
      mode: 'loan',
      text: redaction.sanitizedText,
      language: params.language,
    },
  );
  return { data: res.data, redaction };
}

/**
 * Extracts Cart checkout fee lines from LOCALLY extracted plain text.
 * Automatically masks sensitive personal data before transmission.
 */
export async function extractCartWithGemini(params: {
  text: string;
  language: Language;
}): Promise<{ data: GeminiCartExtraction; redaction: PiiRedactionResult }> {
  assertClientTextOnly(params.text);
  const redaction = maskPiiInText(params.text);
  const res = await postTextOnlyJson<{ mode: 'cart'; data: GeminiCartExtraction }>(
    '/api/gemini/extract-document',
    {
      mode: 'cart',
      text: redaction.sanitizedText,
      language: params.language,
    },
  );
  return { data: res.data, redaction };
}

/**
 * Runs supplementary always-on Gemini review using deterministic summary numbers
 * and optional masked plain text extracted locally.
 */
export async function fetchGeminiModuleReview(params: {
  module: 'loan' | 'insurance' | 'cart';
  summaryPayload: Record<string, unknown>;
  sourceText?: string;
  language: Language;
}): Promise<{ review: GeminiModuleReview; redaction: PiiRedactionResult }> {
  if (params.sourceText) {
    assertClientTextOnly(params.sourceText);
  }
  const redaction = maskPiiInText(params.sourceText ?? '');
  const { sanitized: maskedSummary, extraMasked } = maskPiiInObject(params.summaryPayload);

  const review = await postTextOnlyJson<GeminiModuleReview>('/api/gemini/analyze-module', {
    module: params.module,
    summaryPayload: maskedSummary,
    sourceText: redaction.sanitizedText || undefined,
    language: params.language,
  });

  return {
    review: {
      ...review,
      maskedItemsCount: redaction.totalMasked + extraMasked,
    },
    redaction,
  };
}

/**
 * Runs General Terms & Conditions analysis strictly on masked plain text.
 */
export async function analyzeTermsWithGemini(params: {
  input: TermsInput;
  language: Language;
}): Promise<{ result: TermsAnalysisResult; redaction: PiiRedactionResult }> {
  assertClientTextOnly(params.input.text);
  const redaction = maskPiiInText(params.input.text);
  const titleMasked = maskPiiInText(params.input.title);
  const typeMasked = maskPiiInText(params.input.documentType);

  const raw = await postTextOnlyJson<Omit<TermsAnalysisResult, 'input'>>(
    '/api/gemini/analyze-terms',
    {
      title: titleMasked.sanitizedText,
      documentType: typeMasked.sanitizedText,
      text: redaction.sanitizedText,
      language: params.language,
    },
  );

  return {
    result: {
      ...raw,
      maskedItemsCount: redaction.totalMasked,
      input: {
        ...params.input,
        title: params.input.title || raw.detectedTitle,
        documentType: params.input.documentType || raw.documentType,
        text: params.input.text,
      },
    },
    redaction,
  };
}
