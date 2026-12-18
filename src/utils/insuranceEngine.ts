import rawRules from '../data/insuranceRules.json';
import type {
  DocumentHighlightSpan,
  InsuranceAnalysisResult,
  InsuranceInput,
  InsuranceRule,
  Language,
  MatchedClause,
  Severity,
} from '../types/analysis';

export const INSURANCE_RULES: InsuranceRule[] = rawRules as InsuranceRule[];

interface IndexedSentence {
  text: string;
  start: number;
  end: number;
  index: number;
}

/**
 * Splits policy text into indexed sentences preserving exact character offsets
 * so every detected clause maps straight back to the original text.
 */
function splitIntoSentences(text: string): IndexedSentence[] {
  const sentences: IndexedSentence[] = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n+|$)/g;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      const leadingWs = raw.indexOf(trimmed);
      sentences.push({
        text: trimmed,
        start: match.index + leadingWs,
        end: match.index + leadingWs + trimmed.length,
        index: idx,
      });
      idx += 1;
    }
  }
  return sentences;
}

/**
 * Guards against obvious positive/waiver statements (e.g., "no room-rent cap", "zero co-payment",
 * "no proportionate cuts") so the engine never flags consumer-friendly waivers as risks.
 */
function isNegatedWaiver(ruleId: string, sentence: string): boolean {
  const s = sentence.toLowerCase();
  if (ruleId === 'room_rent_cap') {
    return (
      /\bno\s+(?:daily\s+)?(?:rupee\s+)?(?:room[\s-]?rent\s+)?(?:cap|limit|ceiling|restriction)\b/.test(s) ||
      /\bwithout\s+(?:any\s+)?room[\s-]?rent\s+(?:cap|limit)\b/.test(s) ||
      /\bat\s+actuals\b/.test(s) && /\bno\s+(?:daily\s+)?(?:rupee\s+)?(?:cap|ceiling|limit)\b/.test(s)
    );
  }
  if (ruleId === 'proportionate_deduction') {
    return /\b(?:no|zero|without|waived?)\s+(?:any\s+)?proportionate\s+(?:deduction|cut|reduction)s?\b/.test(s);
  }
  if (ruleId === 'copayment') {
    return /\b(?:no|zero|0%|nil|without)\s+(?:mandatory\s+)?co[\s-]?pay(?:ment)?\b/.test(s);
  }
  if (ruleId === 'sub_limits') {
    return /\b(?:no|zero|without)\s+(?:disease[\s-]?wise\s+)?sub[\s-]?limits?\b/.test(s);
  }
  if (ruleId === 'consumables_exclusion') {
    return /\bconsumables?\s+(?:are\s+)?(?:covered|included|payable)\b/.test(s);
  }
  return false;
}

/**
 * Deterministic insurance policy clause analyzer.
 * Formula: Claim-Risk Score = min(100, sum(detected rule weights) * 2).
 * Never invents clauses — every finding links strictly to verbatim source text.
 */
export function analyzeInsurancePolicy(
  input: InsuranceInput,
  language: Language = 'en',
  rules: InsuranceRule[] = INSURANCE_RULES,
): InsuranceAnalysisResult {
  const text = input.text || '';
  const sentences = splitIntoSentences(text);
  const wordCount = text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const matches: MatchedClause[] = [];
  const rawSpans: DocumentHighlightSpan[] = [];

  for (const rule of rules) {
    let bestSentence: IndexedSentence | null = null;
    let bestMatchedTerms: string[] = [];

    for (const sentence of sentences) {
      if (isNegatedWaiver(rule.id, sentence.text)) {
        continue;
      }

      const foundTerms: string[] = [];
      for (const patternStr of rule.patterns) {
        try {
          const rx = new RegExp(patternStr, 'gi');
          let m: RegExpExecArray | null;
          while ((m = rx.exec(sentence.text)) !== null) {
            if (m[0] && m[0].trim().length > 0) {
              foundTerms.push(m[0].trim());
              rawSpans.push({
                start: sentence.start + m.index,
                end: sentence.start + m.index + m[0].length,
                severity: rule.severity,
                ruleId: rule.id,
                title: rule.title[language],
              });
            }
            if (m.index === rx.lastIndex) rx.lastIndex += 1;
          }
        } catch {
          // Skip invalid custom regex safely
        }
      }

      if (foundTerms.length > 0 && !bestSentence) {
        bestSentence = sentence;
        bestMatchedTerms = Array.from(new Set(foundTerms));
      }
    }

    if (bestSentence) {
      matches.push({
        ruleId: rule.id,
        category: rule.category,
        categoryLabels: rule.categoryLabels,
        title: rule.title,
        weight: rule.weight,
        severity: rule.severity,
        sourceText: bestSentence.text,
        matchedTerms: bestMatchedTerms,
        sentenceIndex: bestSentence.index,
        charStart: bestSentence.start,
        charEnd: bestSentence.end,
        explanation: rule.explanation,
        claimImpact: rule.claimImpact,
        recommendation: rule.recommendation,
        questionToAsk: rule.questionToAsk,
      });
    }
  }

  // Sort detected clauses by weight descending (highest risk first)
  matches.sort((a, b) => b.weight - a.weight);

  const rawWeightSum = matches.reduce((acc, m) => acc + m.weight, 0);
  const claimRiskScore = Math.min(100, rawWeightSum * 2);

  const severity: Severity =
    claimRiskScore >= 60 ? 'high' : claimRiskScore >= 30 ? 'moderate' : 'low';

  // Merge overlapping document highlight spans keeping highest severity
  const sevRank: Record<Severity, number> = { low: 1, moderate: 2, high: 3 };
  const sortedSpans = [...rawSpans].sort((a, b) => a.start - b.start || b.end - a.end);
  const mergedSpans: DocumentHighlightSpan[] = [];

  for (const span of sortedSpans) {
    const prev = mergedSpans[mergedSpans.length - 1];
    if (!prev || span.start >= prev.end) {
      mergedSpans.push({ ...span });
    } else {
      prev.end = Math.max(prev.end, span.end);
      if (sevRank[span.severity] > sevRank[prev.severity]) {
        prev.severity = span.severity;
        prev.ruleId = span.ruleId;
        prev.title = span.title;
      }
    }
  }

  return {
    input,
    claimRiskScore,
    rawWeightSum,
    severity,
    totalRulesChecked: rules.length,
    wordCount,
    sentenceCount: sentences.length,
    matches,
    highlightSpans: mergedSpans,
    analyzedAt: new Date().toISOString(),
  };
}
