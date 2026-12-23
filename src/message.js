const DEFAULT_TARGET_WORDS = 22;
const DEFAULT_MIN_WORDS = 20;
const DEFAULT_MAX_WORDS = 25;

export function splitSentences(text) {
  const matches = String(text ?? '').match(/[^.!?…]+[.!?…]+(?:["')\]]+)?|[^.!?…]+$/g);
  return (matches ?? []).map((sentence) => sentence.trim()).filter(Boolean);
}

export function countWords(text) {
  const matches = String(text ?? '').match(/[A-Za-zÀ-ÿ0-9]+(?:['’-][A-Za-zÀ-ÿ0-9]+)*/g);
  return matches ? matches.length : 0;
}

export function splitSentencesIntoParts(
  sentences,
  { target = DEFAULT_TARGET_WORDS, min = DEFAULT_MIN_WORDS, max = DEFAULT_MAX_WORDS } = {}
) {
  const list = Array.isArray(sentences)
    ? sentences.map((sentence) => String(sentence ?? '').trim()).filter(Boolean)
    : [];
  if (list.length === 0) return [];
  const safeTarget = Math.max(4, target);
  const safeMin = Math.max(2, Math.min(min, safeTarget));
  const safeMax = Math.max(safeTarget, max);
  const parts = [];
  let current = [];
  let currentWords = 0;
  const flush = () => {
    if (current.length > 0) {
      parts.push(current.join(' '));
      current = [];
      currentWords = 0;
    }
  };
  for (const sentence of list) {
    const words = countWords(sentence);
    if (current.length === 0) {
      current.push(sentence);
      currentWords = words;
      continue;
    }
    const nextTotal = currentWords + words;
    if (currentWords > safeMax) {
      flush();
      current.push(sentence);
      currentWords = words;
      continue;
    }
    if (currentWords >= safeMin && (nextTotal > safeMax || currentWords >= safeTarget)) {
      flush();
      current.push(sentence);
      currentWords = words;
      continue;
    }
    if (nextTotal > safeMax) {
      const distanceCurrent = Math.abs(currentWords - safeTarget);
      const distanceCombined = Math.abs(nextTotal - safeTarget);
      if (distanceCombined < distanceCurrent) {
        current.push(sentence);
        currentWords = nextTotal;
        flush();
      } else {
        flush();
        current.push(sentence);
        currentWords = words;
      }
      continue;
    }
    current.push(sentence);
    currentWords = nextTotal;
    if (currentWords >= safeTarget) flush();
  }
  flush();
  return parts;
}

export function splitMessageParts(text, options = {}) {
  const source = String(text ?? '').trim();
  if (!source) return [];
  if (/\n\s*\n/.test(source)) {
    return source
      .split(/\n\s*\n/)
      .map((part) => part.trim())
      .filter(Boolean);
  }
  const sentences = splitSentences(source);
  if (sentences.length <= 1) return [source];
  const parts = splitSentencesIntoParts(sentences, options);
  return parts.length > 0 ? parts : [source];
}

export function formatMessageParts(text, options = {}) {
  const parts = splitMessageParts(text, options);
  return {
    parts,
    text: parts.length > 1 ? parts.join('\n\n') : String(text ?? '').trim()
  };
}
