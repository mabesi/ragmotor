import { tokenize } from './normalizer.js';
import { chunkDocuments } from './chunker.js';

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
  return {
    id: String(item.id ?? `qa-${index + 1}`),
    question,
    questionTokens: tokenize(question),
    questionNorm: tokenize(question).join(' '),
    answer,
    answerTokens: tokenize(answer),
    answerNorm: tokenize(answer).join(' '),
    topic,
    links: normalizeLinks(item.links ?? item.vinculos)
  };
}

function normalizeChunk(chunk, index) {
  const text = String(chunk.text ?? chunk.content ?? '').trim();
  if (!text) return null;
  const title = String(chunk.title ?? chunk.titulo ?? '').trim();
  const theme = String(chunk.theme ?? chunk.tema ?? chunk.topic ?? '').trim();
  return {
    id: String(chunk.id ?? `chunk-${index + 1}`),
    title,
    theme,
    sourceTitle: String(chunk.sourceTitle ?? '').trim(),
    text,
    textTokens: tokenize(text),
    textNorm: tokenize(text).join(' '),
    titleTokens: tokenize(`${title} ${theme}`),
    titleNorm: tokenize(`${title} ${theme}`).join(' '),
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

export function prepareBase(base) {
  const rawQA = collectRawQA(base);
  const qa = rawQA.map(normalizeQAItem).filter(Boolean);

  const rawDocuments = collectRawDocuments(base);
  const rawChunks = [];
  for (const doc of rawDocuments) {
    if (doc && Array.isArray(doc.chunks)) {
      for (const chunk of doc.chunks) {
        rawChunks.push({
          ...(typeof chunk === 'string' ? { text: chunk } : chunk),
          title: chunk?.title ?? doc.title,
          links: chunk?.links ?? doc.links
        });
      }
    } else if (doc && Array.isArray(doc.trechos)) {
      for (const chunk of doc.trechos) {
        rawChunks.push({
          ...(typeof chunk === 'string' ? { text: chunk } : chunk),
          title: chunk?.title ?? doc.title,
          links: chunk?.links ?? doc.links
        });
      }
    } else {
      rawChunks.push(...chunkDocuments([doc]));
    }
  }
  const chunks = rawChunks.map(normalizeChunk).filter(Boolean);

  return {
    qa,
    chunks,
    topics: deriveTopics(qa, chunks)
  };
}
