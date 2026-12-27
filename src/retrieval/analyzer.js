import { STOPWORDS, normalizeText, tokenize } from '../normalizer.js';
import { normalizeComparable } from '../similarity.js';
import { resolveQuestion } from '../lexicon.js';
import { stemPortuguese } from './stemmer.js';
import { matchExpressionsInWords } from '../expressions.js';

export function analyzeToken(surface, { protectedTerms } = {}) {
  const normalized = normalizeComparable(surface);
  if (!normalized) return null;
  return {
    surface: normalized,
    stem: stemPortuguese(normalized, protectedTerms)
  };
}

export function analyzeTextTokens(text, { lexicon, protectedTerms, expressions } = {}) {
  const rawWords = tokenize(text, { keepStopwords: true });
  const expressionIndex = expressions ?? lexicon?.expressions ?? null;
  const items = matchExpressionsInWords(rawWords, expressionIndex);
  const analyzed = [];
  const addWord = (rawToken) => {
    if (STOPWORDS.has(rawToken)) return;
    const surface = normalizeComparable(rawToken);
    if (!surface) return;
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
  };
  for (const item of items) {
    if (item.type === 'expression') {
      const expression = item.expression;
      analyzed.push({
        surface: expression.key,
        stem: expression.key,
        original: expression.text,
        expression: true
      });
      for (const word of expression.words) addWord(word);
    } else {
      addWord(item.value);
    }
  }
  return analyzed;
}

export function analyzeQuery(
  question,
  lexicon,
  { knownTokens, protectedTerms, expressions } = {}
) {
  const resolved = resolveQuestion(question, lexicon, { knownTokens, expressions });
  const details =
    resolved.tokenDetails && resolved.tokenDetails.length > 0
      ? resolved.tokenDetails
      : resolved.tokens.map((token) => ({ token, original: token, layer: 'exact', score: 1 }));

  const terms = [];
  const seenTermKeys = new Set();
  for (const detail of details) {
    const isExpression = Boolean(detail.expression) || detail.layer === 'expression';
    const surface = isExpression ? detail.token : normalizeComparable(detail.token);
    if (!surface) continue;
    let matchWeight = 1;
    if (isExpression) {
      matchWeight = 1;
    } else if (detail.layer === 'synonym') {
      matchWeight = detail.matchWeight ?? Math.min(0.98, 0.98 * (detail.confidence ?? 1));
    } else if (detail.layer === 'similarity') {
      const score = Number.isFinite(detail.score) ? detail.score : 0.8;
      matchWeight = Math.max(0.5, Math.min(0.85, 0.85 * score));
    }
    const stem = isExpression ? surface : stemPortuguese(surface, protectedTerms);
    const termKey = `${surface}|${stem}`;
    if (seenTermKeys.has(termKey)) continue;
    seenTermKeys.add(termKey);
    terms.push({
      surface,
      stem,
      original: detail.original ?? detail.token,
      resolutionLayer: detail.layer ?? 'exact',
      resolutionScore: detail.score ?? 1,
      matchWeight,
      ...(isExpression
        ? {
            expression: true,
            relationType: 'expression',
            directAuthorized: true,
            wordCount: detail.wordCount ?? 1
          }
        : {}),
      ...(detail.relationType ? { relationType: detail.relationType } : {}),
      ...(detail.confidence !== undefined ? { confidence: detail.confidence } : {}),
      ...(detail.directAuthorized !== undefined
        ? { directAuthorized: detail.directAuthorized }
        : {})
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
