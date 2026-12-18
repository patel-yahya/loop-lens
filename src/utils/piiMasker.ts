import type { PiiCategoryCount, PiiRedactionResult } from '../types/analysis';

const CATEGORY_LABELS: Record<string, string> = {
  email: 'Email',
  pan: 'PAN',
  aadhaar: 'Aadhaar / VID',
  phone: 'Phone',
  card: 'Card Number',
  upi: 'UPI ID',
  ifsc: 'IFSC Code',
  accountId: 'Account / Loan ID',
  policyId: 'Policy / Member ID',
  govId: 'Government ID',
  name: 'Personal Name',
  dob: 'Date of Birth',
  address: 'Address',
};

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number.parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Automatically redacts sensitive personal identifiers from plain text inside the browser
 * before any text is sent to /api/gemini/*.
 *
 * Designed to preserve financial terms, rupee amounts (e.g. ₹1,00,000), interest rates,
 * durations (12 months, 48 months), and legal clause wording untouched.
 */
export function maskPiiInText(rawText: string): PiiRedactionResult {
  if (!rawText) {
    return { sanitizedText: '', totalMasked: 0, counts: [] };
  }

  const tally = new Map<string, number>();
  const bump = (key: string) => {
    tally.set(key, (tally.get(key) ?? 0) + 1);
  };

  let text = rawText;

  // 1. Email addresses
  text = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    () => {
      bump('email');
      return '[EMAIL_REDACTED]';
    },
  );

  // 2. Indian PAN (e.g., ABCDE1234F)
  text = text.replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, () => {
    bump('pan');
    return '[PAN_REDACTED]';
  });

  // 3. IFSC codes (e.g., HDFC0001234)
  text = text.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, () => {
    bump('ifsc');
    return '[IFSC_REDACTED]';
  });

  // 4. UPI / VPA handles (common Indian PSP suffixes or explicit UPI label)
  text = text.replace(
    /\b[A-Za-z0-9._-]{2,}@(?:ok(?:hdfcbank|icici|axis|sbi)|ybl|ibl|axl|paytm|upi|apl|fbl|jupiteraxis|slice|airtel|icici|hdfcbank|sbi|kotak|indus|rbl|yesbank|barodampay|pingpay|waaxis|wahdfcbank|waicici|wasbi)\b/gi,
    () => {
      bump('upi');
      return '[UPI_REDACTED]';
    },
  );
  text = text.replace(
    /(\b(?:upi|vpa)\s*(?:id|handle)?\s*[:\-–=]\s*)([A-Za-z0-9._-]{2,}@[A-Za-z0-9._-]{2,})/gi,
    (_m, prefix: string) => {
      bump('upi');
      return `${prefix}[UPI_REDACTED]`;
    },
  );

  // 5. Payment card numbers (13–19 digits formatted in groups or labeled; Luhn-verified to avoid false positives)
  text = text.replace(
    /\b(?:\d[ -]?){13,19}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19) return match;
      // Only mask 16-digit card-like groups or valid Luhn sequences with separators
      const hasSeparator = /[ -]/.test(match);
      if (digits.length === 16 && /^[3456]/.test(digits) && passesLuhn(digits)) {
        bump('card');
        return '[CARD_REDACTED]';
      }
      if (hasSeparator && digits.length >= 13 && digits.length <= 19 && /^[3456]/.test(digits) && passesLuhn(digits)) {
        bump('card');
        return '[CARD_REDACTED]';
      }
      return match;
    },
  );

  // 6. Aadhaar (12-digit grouped) & VID (16-digit contextual)
  text = text.replace(
    /(\b(?:aadhaar|aadhar|uid|uidai|vid)\s*(?:no\.?|number|card|#)?\s*[:\-–=]?\s*)([\dXx*]{4}[\s-]?[\dXx*]{4}[\s-]?\d{4}(?:[\s-]?\d{4})?)/gi,
    (_m, prefix: string) => {
      bump('aadhaar');
      return `${prefix}[AADHAAR_REDACTED]`;
    },
  );
  text = text.replace(/\b[2-9]\d{3}[\s-]\d{4}[\s-]\d{4}\b/g, () => {
    bump('aadhaar');
    return '[AADHAAR_REDACTED]';
  });

  // 7. Labeled Account / Loan / CIF / Customer / Reference numbers
  text = text.replace(
    /(\b(?:bank\s+account|account|a\/c|acct|loan\s+account|loan|lan|cif|crn|customer|client|application|folio|demat|order|invoice|txn|transaction)\s*(?:no\.?|number|id|#)\s*[:\-–=]\s*)([A-Za-z0-9][A-Za-z0-9\-\/]{4,26})/gi,
    (match, prefix: string, value: string) => {
      // Skip if already redacted
      if (value.startsWith('[')) return match;
      bump('accountId');
      return `${prefix}[ACCOUNT_ID_REDACTED]`;
    },
  );

  // 8. Labeled Policy / Member / UHID / Claim IDs
  text = text.replace(
    /(\b(?:policy|certificate|member|uhid|tpa|claim|insured|endorsement)\s*(?:no\.?|number|id|#)\s*[:\-–=]\s*)([A-Za-z0-9][A-Za-z0-9\-\/]{4,26})/gi,
    (match, prefix: string, value: string) => {
      if (value.startsWith('[')) return match;
      bump('policyId');
      return `${prefix}[POLICY_ID_REDACTED]`;
    },
  );

  // 9. Labeled Government IDs (Passport, Driving License, Voter ID, SSN)
  text = text.replace(
    /(\b(?:passport|driving\s*licen[cs]e|dl|voter\s*id|epic|ssn|social\s*security|cin|gstin)\s*(?:no\.?|number|id|#)?\s*[:\-–=]\s*)([A-Za-z0-9][A-Za-z0-9\-\/]{5,22})/gi,
    (match, prefix: string, value: string) => {
      if (value.startsWith('[')) return match;
      bump('govId');
      return `${prefix}[ID_REDACTED]`;
    },
  );

  // 10. Phone numbers (+91 / 0-prefixed Indian mobiles, labeled phones, international phones)
  text = text.replace(
    /(?:\+91[\s.-]?|(?<!\d)0)([6-9]\d{4}[\s.-]?\d{5})\b/g,
    () => {
      bump('phone');
      return '[PHONE_REDACTED]';
    },
  );
  text = text.replace(
    /(\b(?:mobile|phone|tel|telephone|contact|whatsapp|cell|ph)\s*(?:no\.?|number|#)?\s*[:\-–=]\s*)(\+?\d[\d\s().-]{7,16}\d)/gi,
    (match, prefix: string, value: string) => {
      if (value.startsWith('[')) return match;
      bump('phone');
      return `${prefix}[PHONE_REDACTED]`;
    },
  );
  // Standalone unformatted 10-digit Indian mobile numbers (guarded against currency prefixes)
  text = text.replace(
    /(?<![₹\d.,/a-zA-Z])([6-9]\d{9})(?![\d.,])/g,
    () => {
      bump('phone');
      return '[PHONE_REDACTED]';
    },
  );

  // 11. Labeled personal names (strictly requires explicit ':' or '=' delimiter so policy clauses like "Insured Person means..." stay untouched)
  text = text.replace(
    /(\b(?:applicant|co-?applicant|borrower|co-?borrower|insured(?:\s+person)?|proposer|policy\s*holder|policyholder|customer|account\s*holder|card\s*holder|nominee|beneficiary|tenant|lessee|employee|father'?s?|mother'?s?|spouse'?s?|guardian)\s*(?:full\s*)?name\s*[:=]\s*|(?:\b(?:applicant|borrower|proposer|policyholder|nominee)\s*[:=]\s*))([^\n\r|;]{2,60})/gi,
    (match, prefix: string, val: string) => {
      const trimmed = val.trim();
      if (!trimmed || trimmed.startsWith('[') || /^(?:yes|no|n\/a|na|self|none|applicable|not applicable)$/i.test(trimmed)) {
        return match;
      }
      bump('name');
      return `${prefix}[NAME_REDACTED]`;
    },
  );

  // 12. Labeled Date of Birth
  text = text.replace(
    /(\b(?:date\s*of\s*birth|d\.?o\.?b\.?)\s*[:\-–=]\s*)(\d{1,4}[\/.\-\s](?:[A-Za-z]{3,9}|\d{1,2})[\/.\-\s]\d{2,4})/gi,
    (_m, prefix: string) => {
      bump('dob');
      return `${prefix}[DOB_REDACTED]`;
    },
  );

  // 13. Labeled Postal / Residential / Delivery Address
  text = text.replace(
    /(\b(?:residential|permanent|correspondence|communication|mailing|billing|delivery|shipping|registered|home)\s+address\s*[:=]\s*|\baddress\s*[:=]\s*)([^\n\r]{8,160})/gi,
    (match, prefix: string, val: string) => {
      if (val.trim().startsWith('[')) return match;
      bump('address');
      return `${prefix}[ADDRESS_REDACTED]`;
    },
  );

  const counts: PiiCategoryCount[] = [];
  let totalMasked = 0;
  for (const [key, count] of tally.entries()) {
    totalMasked += count;
    counts.push({
      key,
      label: CATEGORY_LABELS[key] ?? key,
      count,
    });
  }

  return {
    sanitizedText: text,
    totalMasked,
    counts,
  };
}

/**
 * Recursively masks string fields inside a structured summary payload
 * while keeping numeric figures and booleans untouched.
 */
export function maskPiiInObject<T>(
  input: T,
): { sanitized: T; extraMasked: number } {
  let extraMasked = 0;

  const walk = (val: unknown): unknown => {
    if (typeof val === 'string') {
      const res = maskPiiInText(val);
      extraMasked += res.totalMasked;
      return res.sanitizedText;
    }
    if (Array.isArray(val)) {
      return val.map(walk);
    }
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        out[k] = walk(v);
      }
      return out;
    }
    return val;
  };

  return {
    sanitized: walk(input) as T,
    extraMasked,
  };
}
