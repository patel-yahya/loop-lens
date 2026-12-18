import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const MAX_TEXT_CHARS = 160_000;

const FORBIDDEN_BINARY_KEY_RE =
  /^(file|files|filePayload|inlineData|base64|binary|buffer|attachment|attachments|documentBytes|image|pdf|dataUrl)$/i;
const BINARY_DATA_URI_RE =
  /data:(?:image\/[a-z0-9.+-]+|application\/pdf|application\/octet-stream)\s*(?:;[^,\s]+)*,/i;
const CONTIGUOUS_BASE64_RE = /[A-Za-z0-9+/]{4000,}={0,2}/;
const RAW_PDF_HEADER_RE = /^\s*%PDF-\d\.\d/;

type Language = 'en' | 'hi' | 'gu';

function getLanguageName(lang: unknown): { code: Language; name: string } {
  if (lang === 'hi') return { code: 'hi', name: 'Hindi (हिन्दी, simple everyday phrasing)' };
  if (lang === 'gu') return { code: 'gu', name: 'Gujarati (ગુજરાતી, simple everyday phrasing)' };
  return { code: 'en', name: 'English (simple, accessible everyday phrasing)' };
}

function createHttpError(statusCode: number, message: string): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

/**
 * Hard server-side text-only guard.
 * Rejects any payload containing raw documents, images, base64 blobs, or data URIs.
 */
function assertTextOnlyPayload(value: unknown, depth = 0): void {
  if (depth > 8 || value === null || value === undefined) return;

  if (typeof value === 'string') {
    if (
      BINARY_DATA_URI_RE.test(value) ||
      RAW_PDF_HEADER_RE.test(value) ||
      CONTIGUOUS_BASE64_RE.test(value)
    ) {
      throw createHttpError(
        400,
        'Raw documents, images, and base64 file payloads are rejected by the API. Convert documents to plain masked text locally before sending.',
      );
    }
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      assertTextOnlyPayload(item, depth + 1);
    }
    return;
  }

  if (typeof value === 'object') {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_BINARY_KEY_RE.test(key) && entry !== undefined && entry !== null && entry !== '') {
        throw createHttpError(
          400,
          'Raw document uploads are disabled on the API. Only plain, masked text extracted on your device is accepted.',
        );
      }
      assertTextOnlyPayload(entry, depth + 1);
    }
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw createHttpError(
      503,
      'Gemini API key is not configured. Please add GEMINI_API_KEY in the Settings > Secrets panel.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeGeminiError(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const e = err as { statusCode?: number; message?: string };
    return {
      status: typeof e.statusCode === 'number' ? e.statusCode : 500,
      message: e.message || 'Request failed.',
    };
  }
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API access was denied or the key is invalid. Please check your API key in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota was reached. Please wait a moment or select a billing-enabled key in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'The configured Gemini model could not be reached. Please try again shortly.',
    };
  }
  return {
    status: 502,
    message: `Gemini analysis could not complete: ${raw.slice(0, 220)}`,
  };
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        msg.includes('503') ||
        msg.includes('502') ||
        msg.includes('504') ||
        msg.includes('unavailable') ||
        msg.includes('timeout') ||
        msg.includes('econnreset');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
    }
  }
  throw lastErr;
}

/**
 * Builds strictly text-only content parts for Gemini. Never attaches binary inlineData.
 */
function buildTextOnlyContents(prompt: string, text?: string): { parts: Array<{ text: string }> } {
  const parts: Array<{ text: string }> = [];
  if (text && text.trim()) {
    parts.push({
      text: `MASKED DOCUMENT TEXT (extracted locally on the user's device):\n${text.trim().slice(0, MAX_TEXT_CHARS)}`,
    });
  }
  parts.push({ text: prompt });
  return { parts };
}

function parseJsonSafe<T>(raw: string | undefined, fallbackMsg: string): T {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    throw createHttpError(502, fallbackMsg);
  }
  const cleaned = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw createHttpError(502, fallbackMsg);
  }
}

/* ---------------- JSON Response Schemas ---------------- */

const LOAN_EXTRACT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    label: { type: Type.STRING, nullable: true },
    loanAmount: { type: Type.NUMBER, nullable: true },
    advertisedRate: { type: Type.NUMBER, nullable: true },
    durationMonths: { type: Type.NUMBER, nullable: true },
    processingFeePercent: { type: Type.NUMBER, nullable: true },
    processingFeeFlat: { type: Type.NUMBER, nullable: true },
    gstRateOnProcessing: { type: Type.NUMBER, nullable: true },
    insuranceAddon: { type: Type.NUMBER, nullable: true },
    otherUpfrontDeductions: { type: Type.NUMBER, nullable: true },
    monthlyEmi: { type: Type.NUMBER, nullable: true },
    evidence: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          value: { type: Type.STRING },
          snippet: { type: Type.STRING },
        },
        required: ['field', 'value', 'snippet'],
      },
    },
    notes: { type: Type.STRING },
  },
  required: ['evidence', 'notes'],
};

const CART_EXTRACT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    label: { type: Type.STRING, nullable: true },
    itemTotal: { type: Type.NUMBER, nullable: true },
    smallCartFee: { type: Type.NUMBER, nullable: true },
    smallCartThreshold: { type: Type.NUMBER, nullable: true },
    handlingFee: { type: Type.NUMBER, nullable: true },
    deliveryFee: { type: Type.NUMBER, nullable: true },
    surgeFee: { type: Type.NUMBER, nullable: true },
    otherFees: { type: Type.NUMBER, nullable: true },
    gstAmount: { type: Type.NUMBER, nullable: true },
    evidence: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          value: { type: Type.STRING },
          snippet: { type: Type.STRING },
        },
        required: ['field', 'value', 'snippet'],
      },
    },
    notes: { type: Type.STRING },
  },
  required: ['evidence', 'notes'],
};

const MODULE_REVIEW_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      description: 'One of: proceed, review, caution',
    },
    verdictLabel: { type: Type.STRING },
    summary: { type: Type.STRING },
    additionalRedFlags: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          severity: { type: Type.STRING, description: 'low, moderate, or high' },
          quote: { type: Type.STRING, nullable: true },
          explanation: { type: Type.STRING },
        },
        required: ['title', 'severity', 'explanation'],
      },
    },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ['title', 'detail'],
      },
    },
    questionsToAsk: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'verdict',
    'verdictLabel',
    'summary',
    'additionalRedFlags',
    'recommendations',
    'questionsToAsk',
  ],
};

const TERMS_AUDIT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    detectedTitle: { type: Type.STRING },
    documentType: { type: Type.STRING },
    scopeSummary: { type: Type.STRING },
    verdict: { type: Type.STRING, description: 'proceed, review, or caution' },
    verdictLabel: { type: Type.STRING },
    exposureScore: { type: Type.INTEGER, description: '0 to 100 consumer risk score' },
    severity: { type: Type.STRING, description: 'low, moderate, or high' },
    scoreMeaning: { type: Type.STRING },
    categoryRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          score: { type: Type.INTEGER, description: '1 to 10 impact weight' },
          severity: { type: Type.STRING, description: 'low, moderate, or high' },
        },
        required: ['category', 'score', 'severity'],
      },
    },
    flaggedClauses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING },
          title: { type: Type.STRING },
          severity: { type: Type.STRING, description: 'low, moderate, or high' },
          weight: { type: Type.INTEGER, description: '1 to 10' },
          sourceQuote: { type: Type.STRING },
          riskyPhrase: { type: Type.STRING },
          plainExplanation: { type: Type.STRING },
          realWorldImpact: { type: Type.STRING },
        },
        required: [
          'id',
          'category',
          'title',
          'severity',
          'weight',
          'sourceQuote',
          'riskyPhrase',
          'plainExplanation',
          'realWorldImpact',
        ],
      },
    },
    summary: { type: Type.STRING },
    decisionGuidance: { type: Type.STRING },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          impact: { type: Type.STRING, nullable: true },
        },
        required: ['title', 'detail'],
      },
    },
    checklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'detectedTitle',
    'documentType',
    'scopeSummary',
    'verdict',
    'verdictLabel',
    'exposureScore',
    'severity',
    'scoreMeaning',
    'categoryRisks',
    'flaggedClauses',
    'summary',
    'decisionGuidance',
    'recommendations',
    'checklist',
  ],
};

function sanitizeSeverity(val: unknown): 'low' | 'moderate' | 'high' {
  const s = typeof val === 'string' ? val.toLowerCase().trim() : '';
  if (s === 'high') return 'high';
  if (s === 'moderate' || s === 'medium') return 'moderate';
  return 'low';
}

function sanitizeVerdict(val: unknown): 'proceed' | 'review' | 'caution' {
  const s = typeof val === 'string' ? val.toLowerCase().trim() : '';
  if (s === 'caution') return 'caution';
  if (s === 'proceed') return 'proceed';
  return 'review';
}

const REDACTION_GUIDANCE =
  'Tokens such as [PAN_REDACTED], [AADHAAR_REDACTED], [PHONE_REDACTED], [EMAIL_REDACTED], [CARD_REDACTED], [UPI_REDACTED], [IFSC_REDACTED], [ACCOUNT_ID_REDACTED], [POLICY_ID_REDACTED], [NAME_REDACTED], [ADDRESS_REDACTED], or [DOB_REDACTED] are intentional privacy masks applied on the user device before transmission. Do NOT flag them as missing terms, anomalies, or risks.';

async function startServer() {
  const app = express();

  // Strictly reject multipart/binary uploads on /api routes
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const contentType = (req.headers['content-type'] || '').toLowerCase();
    if (
      contentType.includes('multipart/form-data') ||
      contentType.includes('application/pdf') ||
      contentType.startsWith('image/') ||
      contentType.includes('application/octet-stream')
    ) {
      res.status(400).json({
        error:
          'Binary document uploads are not accepted. Documents must be converted to masked plain text locally in your browser.',
      });
      return;
    }
    next();
  });

  // 1 MB text-only JSON body cap (never sized for PDFs or images)
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const configured = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
    );
    res.json({
      ok: true,
      geminiConfigured: configured,
      model: MODEL_NAME,
      textOnly: true,
    });
  });

  // 1. Extract structured fields from LOCALLY EXTRACTED & MASKED plain text only
  app.post('/api/gemini/extract-document', async (req: Request, res: Response) => {
    try {
      assertTextOnlyPayload(req.body);
      const { mode, text, language } = req.body ?? {};
      if (mode === 'text') {
        throw createHttpError(
          400,
          'Server-side document OCR is disabled. All PDF and image OCR runs locally in your browser.',
        );
      }
      if (mode !== 'loan' && mode !== 'cart') {
        throw createHttpError(400, 'Invalid extraction mode. Expected "loan" or "cart".');
      }

      const cleanText = typeof text === 'string' ? text.trim() : '';
      if (!cleanText) {
        throw createHttpError(400, 'Please provide extracted plain text to parse.');
      }

      const lang = getLanguageName(language);
      const ai = getGeminiClient();

      if (mode === 'loan') {
        const prompt = `Extract ONLY loan offer / Key Fact Statement (KFS) fields that are explicitly printed in the masked plain text above (which may come from local PDF text extraction or local OCR, including minor OCR spacing artifacts and English/Hindi/Gujarati labels).
Strict rules:
- NEVER invent, guess, estimate, or compute missing fields. Return null for any field not explicitly present.
- For tenure written in years, convert to months (e.g., 2 years -> 24).
- If processing fee is printed as a percentage, set processingFeePercent and keep processingFeeFlat null. If printed as a rupee/currency amount, set processingFeeFlat and keep processingFeePercent null.
- In evidence[], list each extracted field with its formatted value and exact snippet from the provided text.
- ${REDACTION_GUIDANCE}
- Write notes concisely in ${lang.name}.`;

        const response = await generateWithRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: buildTextOnlyContents(prompt, cleanText),
            config: {
              systemInstruction:
                'You are a strict text-only financial field extraction engine for Loop Lens. Accuracy over completeness: return null whenever a number is absent or ambiguous.',
              responseMimeType: 'application/json',
              responseSchema: LOAN_EXTRACT_SCHEMA,
            },
          }),
        );

        const parsed = parseJsonSafe<Record<string, unknown>>(
          response.text,
          'Could not parse extracted loan fields from Gemini response.',
        );
        res.json({ mode: 'loan', data: parsed });
        return;
      }

      // mode === 'cart'
      const prompt = `Extract ONLY online shopping cart / checkout receipt line items explicitly shown in the masked plain text above (which may come from local CSV/PDF text or local OCR of a receipt screenshot, including minor OCR noise and English/Hindi/Gujarati labels).
Strict rules:
- NEVER invent, estimate, or infer missing fees. Return null for any fee line not explicitly present.
- Distinguish itemTotal (product subtotal before extra fees) from grand total payable. Do NOT put grand total into itemTotal.
- Map minimum-order / low-cart fees to smallCartFee; platform / convenience / handling fees to handlingFee; delivery / shipping partner charges to deliveryFee; rain / surge / peak-hour / late-night charges to surgeFee; taxes/GST specifically on fees (or itemized taxes) to gstAmount; packaging/priority/bag/COD charges to otherFees.
- If a threshold like "Add ₹79 more for free delivery above ₹499" is present, capture 499 in smallCartThreshold.
- ${REDACTION_GUIDANCE}
- Write notes concisely in ${lang.name}.`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: buildTextOnlyContents(prompt, cleanText),
          config: {
            systemInstruction:
              'You are a strict text-only receipt and checkout breakdown extraction engine for Loop Lens. Never fabricate unseen charges.',
            responseMimeType: 'application/json',
            responseSchema: CART_EXTRACT_SCHEMA,
          },
        }),
      );

      const parsed = parseJsonSafe<Record<string, unknown>>(
        response.text,
        'Could not parse extracted cart fields from Gemini response.',
      );
      res.json({ mode: 'cart', data: parsed });
    } catch (err) {
      const { status, message } = normalizeGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Supplementary always-on Gemini review alongside deterministic Loan / Insurance / Cart engines (TEXT-ONLY)
  app.post('/api/gemini/analyze-module', async (req: Request, res: Response) => {
    try {
      assertTextOnlyPayload(req.body);
      const { module, summaryPayload, sourceText, language } = req.body ?? {};
      if (module !== 'loan' && module !== 'insurance' && module !== 'cart') {
        throw createHttpError(400, 'Invalid module. Expected loan, insurance, or cart.');
      }
      const validatedModule: 'loan' | 'insurance' | 'cart' = module;
      if (!summaryPayload || typeof summaryPayload !== 'object') {
        throw createHttpError(400, 'Missing deterministic summaryPayload.');
      }

      const lang = getLanguageName(language);
      const ai = getGeminiClient();
      const safeSource =
        typeof sourceText === 'string' ? sourceText.trim().slice(0, MAX_TEXT_CHARS) : '';

      const promptByModule: Record<'loan' | 'insurance' | 'cart', string> = {
        loan: `Review this already-calculated deterministic loan audit and any attached masked lender fine print.
DETERMINISTIC RESULTS (ground truth — NEVER alter or contradict these numbers):
${JSON.stringify(summaryPayload, null, 2)}

Tasks:
1. Give a clear consumer decision verdict: "proceed" (fair/transparent), "review" (moderate extra cost or points to negotiate), or "caution" (steep hidden cost / high APR spread / risky clauses).
2. Provide a concise 2–3 sentence plain-language summary helping an ordinary borrower decide.
3. If masked source text is supplied, inspect it for ANY additional clauses missed by numeric math (prepayment/foreclosure lock-in, penal interest, auto-debit bounce fees, variable rate reset, cross-default, arbitration, recovery agent clauses) and attach the exact verbatim quote. Do NOT invent clauses not in the text.
4. Provide 2–3 practical recommendations and 2–3 sharp questions to ask the lender.
5. ${REDACTION_GUIDANCE}
Respond strictly in ${lang.name}.`,

        insurance: `Review this masked health/insurance policy wording alongside the clauses our deterministic 12-rule engine already matched.
DETERMINISTIC RULE MATCHES (ground truth):
${JSON.stringify(summaryPayload, null, 2)}

Tasks:
1. Inspect the full masked policy text for ANY nuanced, paraphrased, or non-standard restrictions NOT already listed in the deterministic matches (e.g., zone-based deductions, AYUSH caps, domiciliary limits, grace period traps, mandatory wellness tracking, claim rejection technicalities, freeze/age-lock riders, sub-limits phrased unusually). The text may originate from local OCR (English, Hindi, or Gujarati).
2. For EVERY item in additionalRedFlags, copy an exact verbatim quote from the provided masked text into "quote". NEVER invent policy conditions absent from the text. If no extra risks exist beyond deterministic matches, return an empty additionalRedFlags array.
3. Give an overall consumer decision verdict ("proceed", "review", or "caution") and a concise plain-language summary of what matters most during hospitalization.
4. Provide 2–3 focused recommendations and 2–3 practical questions for the insurer.
5. ${REDACTION_GUIDANCE}
Respond strictly in ${lang.name}.`,

        cart: `Review this already-calculated deterministic e-commerce cart audit and any attached masked receipt text.
DETERMINISTIC RESULTS (ground truth — NEVER alter or contradict these numbers):
${JSON.stringify(summaryPayload, null, 2)}

Tasks:
1. Give a practical buyer verdict: "proceed" (reasonable fee ratio), "review" (avoidable charges present), or "caution" (steep fee inflation).
2. Write a concise 2–3 sentence plain-language summary explaining whether this order makes financial sense as-is.
3. Check the fee structure and any attached masked receipt text for checkout friction or sneaky add-ons (pre-checked priority/tip/donation, packaging markups, double delivery+handling charges, non-refundable clauses). Include verbatim quote if referencing receipt text.
4. Give 2–3 concrete ways to cut costs on this order and 1–2 quick checks before clicking Pay.
5. ${REDACTION_GUIDANCE}
Respond strictly in ${lang.name}.`,
      };

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: buildTextOnlyContents(promptByModule[validatedModule], safeSource || undefined),
          config: {
            systemInstruction:
              'You are Loop Lens consumer-protection analysis assistant operating strictly on masked plain text. Ground every statement in the supplied deterministic metrics and verbatim text. Never fabricate figures or legal terms. Be concise, calm, and practical.',
            responseMimeType: 'application/json',
            responseSchema: MODULE_REVIEW_SCHEMA,
          },
        }),
      );

      const raw = parseJsonSafe<{
        verdict?: string;
        verdictLabel?: string;
        summary?: string;
        additionalRedFlags?: Array<{
          title: string;
          severity: string;
          quote?: string | null;
          explanation: string;
        }>;
        recommendations?: Array<{ title: string; detail: string }>;
        questionsToAsk?: string[];
      }>(response.text, 'Could not parse Gemini review response.');

      res.json({
        verdict: sanitizeVerdict(raw.verdict),
        verdictLabel: raw.verdictLabel || 'Review Carefully',
        summary: raw.summary || '',
        additionalRedFlags: (raw.additionalRedFlags || []).map((f, idx) => ({
          id: `gem-flag-${idx}`,
          title: f.title,
          severity: sanitizeSeverity(f.severity),
          quote: f.quote || undefined,
          explanation: f.explanation,
        })),
        recommendations: (raw.recommendations || []).map((r, idx) => ({
          id: `gem-rec-${idx}`,
          title: r.title,
          detail: r.detail,
        })),
        questionsToAsk: raw.questionsToAsk || [],
        model: MODEL_NAME,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = normalizeGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Dedicated General Terms & Conditions Analyzer (TEXT-ONLY)
  app.post('/api/gemini/analyze-terms', async (req: Request, res: Response) => {
    try {
      assertTextOnlyPayload(req.body);
      const { title, documentType, text, language } = req.body ?? {};
      const cleanText = typeof text === 'string' ? text.trim() : '';

      if (!cleanText) {
        throw createHttpError(
          400,
          'Please provide extracted or pasted Terms & Conditions plain text before analyzing.',
        );
      }

      const lang = getLanguageName(language);
      const ai = getGeminiClient();
      const userTitleHint =
        typeof title === 'string' && title.trim() ? title.trim().slice(0, 140) : '';
      const userTypeHint =
        typeof documentType === 'string' && documentType.trim()
          ? documentType.trim().slice(0, 80)
          : '';

      const prompt = `Analyze this masked Terms & Conditions / contract / consumer agreement plain text (extracted locally in the user's browser; may contain English, Hindi, or Gujarati and minor OCR spacing artifacts) to help an ordinary person understand what they are agreeing to before accepting or signing.
${userTitleHint ? `User-provided title: ${userTitleHint}` : ''}
${userTypeHint ? `User-provided document type hint: ${userTypeHint}` : 'Detect the exact document type automatically (e.g., Subscription Terms, Rental Agreement, Credit Card MITC, App Privacy & Terms, Warranty Policy, Freelance Contract, BNPL Terms).'}

Strict grounding rules:
- NEVER invent clauses, fees, lock-ins, or obligations that are not explicitly in the provided text.
- Every flagged clause MUST include the exact verbatim sentence/excerpt from the provided masked text in "sourceQuote" and the exact risky substring inside that quote in "riskyPhrase".
- Evaluate common consumer risk categories where present: Auto-Renewal & Billing, Hidden Fees & Penalties, Cancellation & Refund Restrictions, Unilateral Term Changes, Liability Waivers & Indemnification, Arbitration & Jurisdiction, Data Sharing & Privacy, Lock-In / Termination Rights, Intellectual Property / Content License.
- Compute exposureScore (0–100 integer): 0–29 = "low", 30–59 = "moderate", 60–100 = "high". Match severity strictly to exposureScore.
- Set verdict: "proceed" (low risk / standard fair terms), "review" (notable conditions worth double-checking), or "caution" (one-sided / steep penalties / broad waivers).
- Include 3–8 categoryRisks (weight 1–10) representing the risk areas actually found in this text (if clean/short text with zero risks, keep exposureScore low and explain honestly).
- ${REDACTION_GUIDANCE}
- Keep all explanations, titles, scoreMeaning, summary, decisionGuidance, recommendations, and checklist items in ${lang.name}, while keeping sourceQuote and riskyPhrase verbatim from the masked document text.`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: buildTextOnlyContents(prompt, cleanText),
          config: {
            systemInstruction:
              'You are Loop Lens consumer contract analyzer operating strictly on masked plain text. Be transparent, accurate, plain-spoken, and strictly grounded in the provided text.',
            responseMimeType: 'application/json',
            responseSchema: TERMS_AUDIT_SCHEMA,
          },
        }),
      );

      const raw = parseJsonSafe<Record<string, unknown>>(
        response.text,
        'Could not parse Terms & Conditions analysis from Gemini.',
      );

      const rawScore = Number(raw.exposureScore);
      const exposureScore = Number.isFinite(rawScore)
        ? Math.max(0, Math.min(100, Math.round(rawScore)))
        : 0;
      const severity: 'low' | 'moderate' | 'high' =
        exposureScore >= 60 ? 'high' : exposureScore >= 30 ? 'moderate' : 'low';

      const categoryRisks = Array.isArray(raw.categoryRisks)
        ? raw.categoryRisks.map((c: Record<string, unknown>) => ({
            category: String(c.category || 'General'),
            score: Math.max(1, Math.min(10, Math.round(Number(c.score) || 1))),
            severity: sanitizeSeverity(c.severity),
          }))
        : [];

      const flaggedClauses = Array.isArray(raw.flaggedClauses)
        ? raw.flaggedClauses.map((c: Record<string, unknown>, idx: number) => ({
            id: String(c.id || `clause-${idx + 1}`),
            category: String(c.category || 'General Restriction'),
            title: String(c.title || 'Flagged Term'),
            severity: sanitizeSeverity(c.severity),
            weight: Math.max(1, Math.min(10, Math.round(Number(c.weight) || 5))),
            sourceQuote: String(c.sourceQuote || ''),
            riskyPhrase: String(c.riskyPhrase || ''),
            plainExplanation: String(c.plainExplanation || ''),
            realWorldImpact: String(c.realWorldImpact || ''),
          }))
        : [];

      const recommendations = Array.isArray(raw.recommendations)
        ? raw.recommendations.map((r: Record<string, unknown>, idx: number) => ({
            id: `terms-rec-${idx + 1}`,
            title: String(r.title || 'Recommendation'),
            detail: String(r.detail || ''),
            impact: r.impact ? String(r.impact) : undefined,
          }))
        : [];

      const checklist = Array.isArray(raw.checklist)
        ? raw.checklist
            .map((item: unknown, idx: number) => ({
              id: `terms-chk-${idx + 1}`,
              text: String(item || ''),
            }))
            .filter((i) => i.text.trim().length > 0)
        : [];

      res.json({
        detectedTitle: userTitleHint || String(raw.detectedTitle || 'Terms & Conditions Review'),
        documentType: userTypeHint || String(raw.documentType || 'General Agreement'),
        scopeSummary: String(raw.scopeSummary || 'Masked plain text reviewed'),
        verdict: sanitizeVerdict(raw.verdict),
        verdictLabel: String(raw.verdictLabel || 'Review Carefully'),
        exposureScore,
        severity,
        scoreMeaning: String(raw.scoreMeaning || ''),
        categoryRisks,
        flaggedClauses,
        summary: String(raw.summary || ''),
        decisionGuidance: String(raw.decisionGuidance || ''),
        recommendations,
        checklist,
        extractedText: cleanText.slice(0, 60_000),
        model: MODEL_NAME,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = normalizeGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Clean JSON error handler for malformed/oversized API payloads
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { status?: number; type?: string; message?: string } | undefined;
    if (e?.type === 'entity.too.large' || e?.status === 413) {
      res.status(413).json({
        error:
          'Text payload exceeds the 1 MB API limit. Only extracted plain text is accepted (never raw documents or images).',
      });
      return;
    }
    res.status(400).json({ error: e?.message || 'Invalid JSON request payload.' });
  });

  // Fallback for unknown /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware vs static production dist/
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Loop Lens text-only server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Loop Lens server:', err);
  process.exit(1);
});
