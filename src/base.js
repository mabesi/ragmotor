import { normalizeText, tokenize } from './normalizer.js';
import { chunkDocuments } from './chunker.js';
import { buildRetrievalIndex } from './retrieval/index.js';
import { normalizeRelationObject } from './relations.js';
import { buildExpressions } from './expressions.js';

const MAX_ALIASES = 20;
const MAX_KEYWORDS = 30;
const ALIAS_KEYS = ['aliases', 'alternativeQuestions', 'perguntasAlternativas'];
const KEYWORD_KEYS = ['keywords', 'palavrasChave'];

function normalizeLinks(links) {
  if (!Array.isArray(links)) return [];
  return links
    .filter((link) => link && typeof link === 'object')
    .map((link) => ({
      name: String(link.name ?? link.nome ?? link.label ?? '').trim(),
      address: String(link.address ?? link.url ?? link.href ?? link.endereco ?? '').trim()
    }))
    .filter((link) => link.name && link.address);
}

function normalizeStringList(value, cap) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const key = normalizeText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= cap) break;
  }
  return result;
}

function normalizeAliasData(value, cap) {
  if (!Array.isArray(value)) {
    return { aliases: [], aliasNorms: [], aliasMeta: [], directAliasNorms: [] };
  }
  const aliases = [];
  const aliasNorms = [];
  const aliasMeta = [];
  const byNorm = new Map();
  for (const entry of value) {
    const relation = normalizeRelationObject(entry, {
      defaultType: 'equivalent',
      defaultConfidence: 1,
      untypedWeight: 1,
      textKeys: ['text', 'question', 'alias', 'pergunta', 'value', 'term', 'name']
    });
    if (!relation) continue;
    const trimmed = relation.text;
    const key = normalizeText(trimmed);
    if (!key) continue;
    const metadata = {
      text: trimmed,
      normalized: key,
      relationType: relation.relationType,
      confidence: relation.confidence,
      directAuthorized: relation.directAuthorized,
      weight: relation.weight,
      typed: relation.typed
    };
    if (byNorm.has(key)) {
      const index = byNorm.get(key);
      const existing = aliasMeta[index];
      const shouldReplace =
        (metadata.directAuthorized && !existing.directAuthorized) ||
        (metadata.directAuthorized === existing.directAuthorized &&
          metadata.weight > existing.weight);
      if (shouldReplace) aliasMeta[index] = metadata;
      continue;
    }
    if (aliases.length >= cap) continue;
    byNorm.set(key, aliases.length);
    aliases.push(trimmed);
    aliasNorms.push(key);
    aliasMeta.push(metadata);
  }
  return {
    aliases,
    aliasNorms,
    aliasMeta,
    directAliasNorms: aliasMeta
      .filter((entry) => entry.directAuthorized)
      .map((entry) => entry.normalized)
  };
}

function readRawAliasValue(object, keys) {
  if (!object || typeof object !== 'object') return undefined;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(object, key)) {
      return Array.isArray(object[key]) ? object[key] : undefined;
    }
  }
  return undefined;
}

function readOwnAliasData(object, keys, cap) {
  const raw = readRawAliasValue(object, keys);
  if (raw === undefined) return undefined;
  return normalizeAliasData(raw, cap);
}

function readAliasData(object, keys, cap) {
  return readOwnAliasData(object, keys, cap) ?? normalizeAliasData([], cap);
}

function readOwnList(object, keys, cap) {
  if (!object || typeof object !== 'object') return undefined;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(object, key)) {
      return normalizeStringList(object[key], cap);
    }
  }
  return undefined;
}

function readList(object, keys, cap) {
  const own = readOwnList(object, keys, cap);
  return own ?? [];
}

function slugify(value) {
  return normalizeText(value).replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
}

function normalizeQAItem(item, index) {
  if (!item || typeof item !== 'object') return null;
  const question = String(
    item.question ?? item.pergunta ?? item.q ?? item.title ?? ''
  ).trim();
  const answer = String(
    item.answer ?? item.resposta ?? item.a ?? item.text ?? item.content ?? ''
  ).trim();
  if (!question || !answer) return null;
  const topic = String(item.topic ?? item.tema ?? item.subject ?? '').trim();
  const aliasData = readAliasData(item, ALIAS_KEYS, MAX_ALIASES);
  const keywords = readList(item, KEYWORD_KEYS, MAX_KEYWORDS);
  return {
    id: String(item.id ?? `qa-${index + 1}`),
    question,
    questionTokens: tokenize(question),
    questionNorm: tokenize(question).join(' '),
    questionNormFull: normalizeText(question),
    answer,
    answerTokens: tokenize(answer),
    answerNorm: tokenize(answer).join(' '),
    answerNormFull: normalizeText(answer),
    aliases: aliasData.aliases,
    aliasNorms: aliasData.aliasNorms,
    aliasMeta: aliasData.aliasMeta,
    directAliasNorms: aliasData.directAliasNorms,
    keywords,
    topic,
    links: normalizeLinks(item.links ?? item.vinculos)
  };
}

function normalizeChunk(chunk, index) {
  const text = String(chunk.text ?? chunk.content ?? '').trim();
  if (!text) return null;
  const title = String(chunk.title ?? chunk.titulo ?? '').trim();
  const theme = String(chunk.theme ?? chunk.tema ?? chunk.topic ?? '').trim();
  const aliasData = readAliasData(chunk, ALIAS_KEYS, MAX_ALIASES);
  const keywords = readList(chunk, KEYWORD_KEYS, MAX_KEYWORDS);
  return {
    id: String(chunk.id ?? `chunk-${index + 1}`),
    title,
    theme,
    sourceTitle: String(chunk.sourceTitle ?? '').trim(),
    text,
    textTokens: tokenize(text),
    textNorm: tokenize(text).join(' '),
    textNormFull: normalizeText(text),
    titleTokens: tokenize(`${title} ${theme}`),
    titleNorm: tokenize(`${title} ${theme}`).join(' '),
    aliases: aliasData.aliases,
    aliasNorms: aliasData.aliasNorms,
    aliasMeta: aliasData.aliasMeta,
    directAliasNorms: aliasData.directAliasNorms,
    keywords,
    links: normalizeLinks(chunk.links)
  };
}

function collectRawDocuments(base) {
  if (Array.isArray(base)) {
    return base.filter((item) => item && typeof item === 'object' && !item.question && !item.pergunta);
  }
  if (!base || typeof base !== 'object') return [];
  const documents = [];
  for (const key of ['documents', 'docs', 'documentos']) {
    if (Array.isArray(base[key])) documents.push(...base[key]);
  }
  if (Array.isArray(base.chunks)) {
    documents.push({ chunks: base.chunks });
  }
  if (Array.isArray(base.trechos)) {
    documents.push({ chunks: base.trechos });
  }
  if (Array.isArray(base.items)) {
    for (const item of base.items) {
      if (item && (item.question || item.pergunta)) continue;
      if (item && (item.chunks || item.text || item.content)) documents.push(item);
    }
  }
  return documents;
}

function collectRawQA(base) {
  if (Array.isArray(base)) {
    return base.filter((item) => item && typeof item === 'object' && (item.question || item.pergunta));
  }
  if (!base || typeof base !== 'object') return [];
  const items = [];
  for (const key of ['qa', 'questions', 'perguntas', 'faq']) {
    if (Array.isArray(base[key])) items.push(...base[key]);
  }
  if (Array.isArray(base.items)) {
    for (const item of base.items) {
      if (item && (item.question || item.pergunta)) items.push(item);
    }
  }
  return items;
}

function deriveTopics(qa, chunks) {
  const topicSet = new Set();
  for (const item of qa) {
    if (item.topic) topicSet.add(item.topic);
  }
  for (const chunk of chunks) {
    if (chunk.theme) topicSet.add(chunk.theme);
    else if (chunk.title) topicSet.add(chunk.title);
  }
  if (topicSet.size > 0) return [...topicSet];
  const counts = new Map();
  for (const item of qa) {
    for (const token of [...item.questionTokens, ...item.answerTokens]) {
      if (token.length >= 4) counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  for (const chunk of chunks) {
    for (const token of chunk.textTokens) {
      if (token.length >= 4) counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([token]) => token);
}

function inheritChunkMetadata(chunk, doc) {
  if (!chunk || typeof chunk !== 'object') return chunk;
  const docAliasesRaw = readRawAliasValue(doc, ALIAS_KEYS);
  const docKeywords = readList(doc, KEYWORD_KEYS, MAX_KEYWORDS);
  const ownAliasRaw = readRawAliasValue(chunk, ALIAS_KEYS);
  const ownKeywords = readOwnList(chunk, KEYWORD_KEYS, MAX_KEYWORDS);
  return {
    ...chunk,
    aliases: ownAliasRaw !== undefined ? ownAliasRaw : docAliasesRaw,
    keywords: ownKeywords !== undefined ? ownKeywords : docKeywords
  };
}

export function prepareBase(base, options = {}) {
  const rawQA = collectRawQA(base);
  const qa = rawQA.map(normalizeQAItem).filter(Boolean);

  const rawDocuments = collectRawDocuments(base);
  const rawChunks = [];
  for (const doc of rawDocuments) {
    if (doc && Array.isArray(doc.chunks)) {
      let chunkIndex = 0;
      for (const chunk of doc.chunks) {
        const baseChunk = typeof chunk === 'string' ? { text: chunk } : chunk;
        const withMetadata = inheritChunkMetadata(baseChunk, doc);
        const title = withMetadata?.title ?? doc.title;
        let id = withMetadata?.id;
        if (!id && doc.id) {
          const suffix = slugify(title || `trecho-${chunkIndex + 1}`);
          id = `${doc.id}:${suffix || `trecho-${chunkIndex + 1}`}`;
        }
        rawChunks.push({
          ...withMetadata,
          id,
          title,
          links: withMetadata?.links ?? doc.links
        });
        chunkIndex += 1;
      }
    } else if (doc && Array.isArray(doc.trechos)) {
      let chunkIndex = 0;
      for (const chunk of doc.trechos) {
        const baseChunk = typeof chunk === 'string' ? { text: chunk } : chunk;
        const withMetadata = inheritChunkMetadata(baseChunk, doc);
        const title = withMetadata?.title ?? doc.title;
        let id = withMetadata?.id;
        if (!id && doc.id) {
          const suffix = slugify(title || `trecho-${chunkIndex + 1}`);
          id = `${doc.id}:${suffix || `trecho-${chunkIndex + 1}`}`;
        }
        rawChunks.push({
          ...withMetadata,
          id,
          title,
          links: withMetadata?.links ?? doc.links
        });
        chunkIndex += 1;
      }
    } else if (doc) {
      const docAliasesRaw = readRawAliasValue(doc, ALIAS_KEYS) ?? [];
      const docKeywords = readList(doc, KEYWORD_KEYS, MAX_KEYWORDS);
      const generated = chunkDocuments([doc]);
      generated.forEach((chunk, chunkIndex) => {
        let id = chunk.id;
        if (!id && doc.id) {
          const suffix = slugify(chunk.title || `trecho-${chunkIndex + 1}`);
          id = `${doc.id}:${suffix || `trecho-${chunkIndex + 1}`}`;
        }
        rawChunks.push({
          ...chunk,
          id,
          aliases: docAliasesRaw,
          keywords: docKeywords,
          links: chunk.links ?? doc.links
        });
      });
    }
  }
  const chunks = rawChunks.map(normalizeChunk).filter(Boolean);

  const prepared = {
    qa,
    chunks,
    topics: deriveTopics(qa, chunks)
  };
  prepared.expressions = buildExpressions({
    base: prepared,
    expressions: options.expressions,
    terms: options.terms
  });

  prepared.index = buildRetrievalIndex(prepared, {
    lexicon: options.lexicon,
    protectedTerms: options.protectedTerms,
    expressions: prepared.expressions
  });

  return prepared;
}
