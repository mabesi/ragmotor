import { tokenize } from './normalizer.js';

const MAX_CHUNK_CHARS = 700;

function deriveTheme(text, fallback = '') {
  const counts = new Map();
  for (const token of tokenize(text)) {
    if (token.length < 3) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([token]) => token);
  return top.length > 0 ? top.join(' ') : fallback;
}

function splitByHeadings(text) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const sections = [];
  let current = { heading: null, lines: [] };
  let hasHeading = false;

  for (const line of lines) {
    const match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (match) {
      hasHeading = true;
      if (current.lines.join('\n').trim() || current.heading) {
        sections.push(current);
      }
      current = { heading: match[2].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.join('\n').trim() || current.heading) sections.push(current);
  if (!hasHeading) return null;
  return sections
    .map((section) => ({
      heading: section.heading,
      text: section.lines.join('\n').trim()
    }))
    .filter((section) => section.text || section.heading);
}

function splitLongText(text, maxChars = MAX_CHUNK_CHARS) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];

  const paragraphs = trimmed
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length > 1) {
    const groups = [];
    let current = '';
    for (const paragraph of paragraphs) {
      if (paragraph.length > maxChars) {
        if (current) {
          groups.push(current);
          current = '';
        }
        groups.push(...splitLongText(paragraph, maxChars));
        continue;
      }
      if (current && current.length + paragraph.length + 2 > maxChars) {
        groups.push(current);
        current = paragraph;
      } else {
        current = current ? `${current}\n\n${paragraph}` : paragraph;
      }
    }
    if (current) groups.push(current);
    return groups;
  }

  const sentences = trimmed.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [trimmed];
  const groups = [];
  let current = '';
  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if (sentence.length > maxChars) {
      if (current) {
        groups.push(current);
        current = '';
      }
      for (let index = 0; index < sentence.length; index += maxChars) {
        groups.push(sentence.slice(index, index + maxChars).trim());
      }
      continue;
    }
    if (current && current.length + sentence.length + 1 > maxChars) {
      groups.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) groups.push(current);
  return groups;
}

function normalizeExplicitChunk(chunk, docTitle, index) {
  if (typeof chunk === 'string') {
    const text = chunk.trim();
    if (!text) return null;
    const theme = deriveTheme(text, docTitle);
    return {
      title: docTitle || `Trecho ${index + 1}`,
      theme,
      text
    };
  }
  if (!chunk || typeof chunk !== 'object') return null;
  const text = String(chunk.text ?? chunk.content ?? chunk.body ?? '').trim();
  if (!text) return null;
  const title = String(chunk.title ?? chunk.titulo ?? docTitle ?? `Trecho ${index + 1}`).trim();
  const theme = String(
    chunk.theme ?? chunk.tema ?? chunk.topic ?? deriveTheme(`${title} ${text}`, title)
  ).trim();
  return {
    title,
    theme,
    text,
    links: chunk.links
  };
}

export function chunkDocument(doc, documentIndex = 0) {
  if (!doc) return [];
  if (typeof doc === 'string') {
    const text = doc.trim();
    if (!text) return [];
    return splitLongText(text).map((part, index) => ({
      title: `Documento ${documentIndex + 1} — ${deriveTheme(part, `Trecho ${index + 1}`)}`,
      theme: deriveTheme(part, `documento ${documentIndex + 1}`),
      text: part
    }));
  }

  const title = String(doc.title ?? doc.titulo ?? doc.name ?? '').trim();
  const explicitChunks = Array.isArray(doc.chunks)
    ? doc.chunks
    : Array.isArray(doc.trechos)
      ? doc.trechos
      : null;

  if (explicitChunks) {
    return explicitChunks
      .map((chunk, index) => normalizeExplicitChunk(chunk, title, index))
      .filter(Boolean);
  }

  const rawText = String(doc.text ?? doc.content ?? doc.body ?? doc.conteudo ?? '').trim();
  if (!rawText) return [];

  const sections = splitByHeadings(rawText);
  if (sections && sections.length > 0) {
    const chunks = [];
    for (const section of sections) {
      const parts = splitLongText(section.text);
      for (const part of parts) {
        const chunkTitle = section.heading || title || `Trecho ${chunks.length + 1}`;
        const theme = deriveTheme(`${chunkTitle} ${part}`, chunkTitle);
        chunks.push({
          title: chunkTitle,
          theme,
          text: part,
          sourceTitle: title || chunkTitle
        });
      }
    }
    return chunks;
  }

  const parts = splitLongText(rawText);
  return parts.map((part, index) => {
    const theme = deriveTheme(part, title || `documento ${documentIndex + 1}`);
    const ownTitle =
      title && parts.length === 1
        ? title
        : `${title || `Documento ${documentIndex + 1}`} — ${theme}`;
    return {
      title: ownTitle,
      theme,
      text: part,
      sourceTitle: title
    };
  });
}

export function chunkDocuments(documents = []) {
  const chunks = [];
  documents.forEach((doc, index) => {
    chunks.push(...chunkDocument(doc, index));
  });
  return chunks;
}
