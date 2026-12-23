import { normalizeText, tokenize } from '../normalizer.js';
import { normalizeComparable } from '../similarity.js';
import { resolveQuestion } from '../lexicon.js';
import { stemPortuguese } from './stemmer.js';

export function analyzeToken(surface, { protectedTerms } = {}) {
  const normalized = normalizeComparable(surface);
  if (!normalized) return null;
  return {
    surface: normalized,
    stem: stemPortuguese(normalized, protectedTerms)
  };
}

export function analyzeTextTokens(text, { lexicon, protectedTerms } = {}) {
  const rawTokens = tokenize(text);
  const analyzed = [];
  for (const rawToken of rawTokens) {
    const surface = normalizeComparable(rawToken);
    if (!surface) continue;
    let canonical = surface;
    if (lexicon) {
      const entry = lexicon.entries.get(surface);
      if (entry && entry.layer === 'synonym' && entry.canonical) {
        canonical = normalizeComparable(entry.canonical);
      }
    }
    analyzed.push({
      surface: canonical,
      stem: stemPortuguese(canonical, protectedTerms),
      original: rawToken
    });
  }
  return analyzed;
}

export function analyzeQuery(question, lexicon, { knownTokens, protectedTerms } = {}) {
  const resolved = resolveQuestion(question, lexicon, { knownTokens });
  const details =
    resolved.tokenDetails && resolved.tokenDetails.length > 0
      ? resolved.tokenDetails
      : resolved.tokens.map((token) => ({ token, original: token, layer: 'exact', score: 1 }));

  const terms = [];
  const seenTermKeys = new Set();
  for (const detail of details) {
    const surface = normalizeComparable(detail.token);
    if (!surface) continue;
    let matchWeight = 1;
    if (detail.layer === 'synonym') matchWeight = 0.98;
    else if (detail.layer === 'similarity') {
      const score = Number.isFinite(detail.score) ? detail.score : 0.8;
      matchWeight = Math.max(0.5, Math.min(0.85, 0.85 * score));
    }
    const stem = stemPortuguese(surface, protectedTerms);
    const termKey = `${surface}|${stem}`;
    if (seenTermKeys.has(termKey)) continue;
    seenTermKeys.add(termKey);
    terms.push({
      surface,
      stem,
      original: detail.original ?? detail.token,
      resolutionLayer: detail.layer ?? 'exact',
      resolutionScore: detail.score ?? 1,
      matchWeight
    });
  }

  return {
    normalized: normalizeText(question),
    normalizedWithPhrases: resolved.normalizedWithPhrases,
    tokens: resolved.tokens,
    terms,
    resolved
  };
}
