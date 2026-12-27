import { STOPWORDS, normalizeText, tokenize } from './normalizer.js';

const EXPRESSION_PREFIX = 'exprz_';
const BOUNDARY_STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'pelo', 'pela', 'pelos', 'pelas', 'para',
  'com', 'sem', 'sob', 'sobre', 'entre', 'ate', 'e', 'ou', 'mas', 'porem', 'que',
  'qual', 'quais', 'quem', 'quando', 'onde', 'como', 'porque', 'quanto', 'quantos',
  'quantas', 'se', 'ao', 'aos', 'ja', 'tambem', 'so', 'apenas', 'muito', 'mais',
  'menos', 'cada', 'outro', 'outra', 'este', 'esta', 'esse', 'essa', 'isso', 'isto'
]);
const BODY_CUE_STARTS = new Set([
  'dar', 'deixar', 'nao', 'consigo', 'tomar', 'ter', 'fazer'
]);
const MAX_AUTOMATIC_EXPRESSIONS = 140;

export function expressionKey(words) {
  return `${EXPRESSION_PREFIX}${words.join('_')}`;
}

function wordsForExpression(text) {
  return tokenize(text ?? '', { keepStopwords: true })
    .map((token) => token.trim())
    .filter(Boolean);
}

function normalizeExpressionEntry(entry, source) {
  const rawText =
    typeof entry === 'string'
      ? entry
      : entry && typeof entry === 'object'
        ? entry.text ?? entry.expression ?? entry.phrase ?? entry.term ?? entry.value ?? ''
        : '';
  const text = String(rawText ?? '').trim();
  const words = wordsForExpression(text);
  if (words.length < 2 || words.length > 4) return null;
  if (words.every((word) => STOPWORDS.has(word))) return null;
  return {
    text,
    words,
    normalized: words.join(' '),
    key: expressionKey(words),
    source,
    confidence: source === 'curated' ? 1 : 0.9
  };
}

function isValidAutomaticNgram(words) {
  if (words.length < 2 || words.length > 3) return false;
  if (words.every((word) => STOPWORDS.has(word))) return false;
  if (BOUNDARY_STOPWORDS.has(words[0]) || BOUNDARY_STOPWORDS.has(words[words.length - 1])) return false;
  return words.some((word) => word.length >= 3);
}

function extractNgrams(words, sizes = [2, 3]) {
  const result = [];
  for (const size of sizes) {
    for (let index = 0; index <= words.length - size; index += 1) {
      const ngram = words.slice(index, index + size);
      if (!isValidAutomaticNgram(ngram)) continue;
      result.push(ngram);
    }
  }
  return result;
}

export function buildExpressions({ base, expressions = [], terms } = {}) {
  const curatedSources = [
    expressions,
    terms && typeof terms === 'object' && !Array.isArray(terms) ? terms.expressions : undefined,
    base?.expressions
  ];
  const byNormalized = new Map();
  let order = 0;
  const add = (entry, source, priority) => {
    const normalized = normalizeExpressionEntry(entry, source);
    if (!normalized) return;
    const existing = byNormalized.get(normalized.normalized);
    if (!existing || priority < existing.priority) {
      byNormalized.set(normalized.normalized, {
        ...normalized,
        priority,
        order: existing?.order ?? order++
      });
    }
  };

  for (const source of curatedSources) {
    if (!Array.isArray(source)) continue;
    for (const entry of source) add(entry, 'curated', 0);
  }

  const addKeyword = (keyword) => {
    const words = wordsForExpression(keyword);
    if (words.length < 2 || words.length > 4) return;
    if (words.every((word) => STOPWORDS.has(word))) return;
    add(words.join(' '), 'automatic-keyword', 1);
  };
  const addTitle = (text) => {
    const words = wordsForExpression(text);
    if (words.length < 2 || words.length > 3) return;
    if (words.every((word) => STOPWORDS.has(word))) return;
    if (words.some((word) => STOPWORDS.has(word))) return;
    add(words.join(' '), 'automatic-title', 2);
  };
  const isCueExpression = (words) => {
    if (words.length === 2) {
      return words[0] === 'dar' && !STOPWORDS.has(words[1]);
    }
    if (words.length === 3) {
      if (words[0] === 'deixar' && words[1] === 'de' && !STOPWORDS.has(words[2])) return true;
      if (words[0] === 'nao' && words[1] === 'consigo' && !STOPWORDS.has(words[2])) return true;
      if (words[0] === 'consigo' && !STOPWORDS.has(words[1]) && !STOPWORDS.has(words[2])) return true;
    }
    return false;
  };
  const allTexts = [];
  for (const item of base?.qa ?? []) {
    for (const keyword of item.keywords ?? []) addKeyword(keyword);
    allTexts.push(item.question, ...(item.aliases ?? []), ...(item.keywords ?? []), item.answer);
  }
  for (const chunk of base?.chunks ?? []) {
    for (const keyword of chunk.keywords ?? []) addKeyword(keyword);
    addTitle(chunk.title);
    addTitle(chunk.theme);
    allTexts.push(chunk.title, chunk.theme, ...(chunk.aliases ?? []), ...(chunk.keywords ?? []), chunk.text);
  }
  for (const text of allTexts) {
    const words = wordsForExpression(text);
    if (words.length < 2) continue;
    for (const ngram of extractNgrams(words, [2, 3])) {
      if (isCueExpression(ngram)) add(ngram.join(' '), 'automatic-cue', 3);
    }
  }

  const sorted = [...byNormalized.values()].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.words.length !== b.words.length) return b.words.length - a.words.length;
    return a.order - b.order;
  });
  const curated = sorted.filter((entry) => entry.source === 'curated');
  const automatic = sorted
    .filter((entry) => entry.source !== 'curated')
    .slice(0, MAX_AUTOMATIC_EXPRESSIONS);
  const selected = [...curated, ...automatic];
  const byFirstWord = new Map();
  for (const entry of selected) {
    const first = entry.words[0];
    if (!byFirstWord.has(first)) byFirstWord.set(first, []);
    byFirstWord.get(first).push(entry);
  }
  for (const list of byFirstWord.values()) {
    list.sort((a, b) => b.words.length - a.words.length);
  }
  return { list: selected, byNormalized, byFirstWord };
}

export function matchExpressionsInWords(words, expressionIndex) {
  const source = Array.isArray(words) ? words : [];
  const byFirstWord = expressionIndex?.byFirstWord;
  if (!byFirstWord || byFirstWord.size === 0) {
    return source.map((word) => ({ type: 'word', value: word }));
  }
  const items = [];
  let index = 0;
  while (index < source.length) {
    const candidates = byFirstWord.get(source[index]) ?? [];
    let matched = null;
    for (const expression of candidates) {
      const length = expression.words.length;
      if (index + length > source.length) continue;
      let same = true;
      for (let offset = 0; offset < length; offset += 1) {
        if (source[index + offset] !== expression.words[offset]) {
          same = false;
          break;
        }
      }
      if (same) {
        matched = expression;
        break;
      }
    }
    if (matched) {
      items.push({ type: 'expression', expression: matched });
      index += matched.words.length;
    } else {
      items.push({ type: 'word', value: source[index] });
      index += 1;
    }
  }
  return items;
}

export function normalizeExpressionList(expressions) {
  const list = [];
  for (const entry of expressions?.list ?? []) {
    list.push({
      text: entry.text,
      normalized: entry.normalized,
      key: entry.key,
      source: entry.source,
      confidence: entry.confidence
    });
  }
  return list;
}

export { wordsForExpression };
