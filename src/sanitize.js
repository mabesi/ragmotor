function cleanLinkName(name) {
  return String(name ?? '')
    .replace(/[*_`#\[\]<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeAddress(address) {
  if (typeof address !== 'string') return false;
  const trimmed = address.trim();
  if (!trimmed) return false;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  return true;
}

function normalizeAddress(address) {
  return String(address ?? '').trim();
}

function decodeSafe(address) {
  try {
    return decodeURIComponent(String(address ?? ''));
  } catch {
    return String(address ?? '');
  }
}

function addLink(links, name, address) {
  const safeName = cleanLinkName(name);
  const safeAddress = normalizeAddress(address);
  if (!safeName || !isSafeAddress(safeAddress)) return;
  if (!links.some((link) => link.address === safeAddress && link.name === safeName)) {
    links.push({ name: safeName, address: safeAddress });
  }
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForCheck(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const ABSOLUTE_PATTERNS = [
  [/\b100\s*%\s*(?:seguro|segura|protegido|protegida|secure|safe|protected)\b/gi, 'projetado para ajudar a proteger'],
  [/\b(?:totalmente|completamente|absolutamente|perfeitamente)\s+(?:seguro|segura|protegido|protegida|secure|safe|protected)\b/gi, 'projetado para ajudar a proteger'],
  [/\b(?:seguran[cç]a|security)\s+absoluta?\b/gi, 'boa pratica de seguranca'],
  [/\b(?:garantimos|garantido|garantida|guaranteed)\b/gi, 'projetado para ajudar'],
  [/\b(?:com certeza|sempre seguro|sempre segura|always safe|never leaks|nunca vaza|nunca falha|never fails|imposs[ií]vel (?:vazar|invadir|acessar)|impossible to (?:leak|breach|access)|[àa] prova de|bulletproof)\b/gi, 'projetado para reduzir riscos']
];

export function containsAbsolutePromise(text) {
  const source = String(text ?? '');
  return ABSOLUTE_PATTERNS.some(([pattern]) => {
    pattern.lastIndex = 0;
    return pattern.test(source);
  });
}

export function softenAbsolutePromises(text) {
  let result = String(text ?? '');
  for (const [pattern, replacement] of ABSOLUTE_PATTERNS) {
    pattern.lastIndex = 0;
    result = result.replace(pattern, (match) => {
      const isCapitalized = /^[A-ZÀ-Ý]/.test(match);
      return isCapitalized
        ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
        : replacement;
    });
  }
  const neutral = 'projetado para ajudar a proteger';
  const collapsed = `${neutral}(?:\\s*(?:,|e|and)\\s*${neutral})+`;
  result = result.replace(new RegExp(collapsed, 'gi'), (match) =>
    /^[A-ZÀ-Ý]/.test(match) ? neutral.charAt(0).toUpperCase() + neutral.slice(1) : neutral
  );
  return result;
}

export function containsProviderOrQuotaMention(text) {
  const normalized = normalizeForCheck(text);
  return /\b(quota|cota|rate\s*limit|limite\s+de\s+requisic\w*|limite\s+de\s+taxa|too\s+many\s+requests|excedeu\s+o\s+limite|limite\s+atingido|limite\s+do\s+provedor|limite\s+da\s+api|limite\s+do\s+modelo|provider\s+error|erro\s+do\s+provedor|modelo\s+indisponivel|model\s+unavailable|billing|creditos?\s+de\s+api|api\s+credits|token\s+limit|max\s+tokens|429|503)\b/.test(
    normalized
  );
}

const BACKSTAGE_ORIGIN_PATTERNS = [
  /\b(?:base(?:\s+de\s+conhecimento)?|knowledge\s+base|faq|frequently\s+asked\s+questions|perguntas\s+frequentes)\b/gi,
  /\b(?:fonte|fontes|source|sources)\b/gi
];

const BACKSTAGE_MODEL_PATTERNS = [
  /\b(?:modelo|modelos|model|models|llm|provedor|provedores|provider|providers)\b/gi,
  /\b(?:openai|anthropic|gemini|google\s+ai|groq|mistral|openrouter|opencode[- ]?go|chatgpt|claude|gpt(?:-[a-z0-9.]+)?)\b/gi
];

const SLUG_PATTERN = /\b[a-z0-9]+(?:-[a-z0-9]+){2,}\b/i;
const SLUG_COLON_PATTERN = /\b[a-z0-9]+(?:-[a-z0-9]+)+\s*:/i;
const INTERNAL_REFERENCE_PATTERN = /\b(?:qa|chunk|faq|doc|item)[:_-][A-Za-z0-9][A-Za-z0-9._-]*\b/i;
const RAW_LINK_PATTERN = /(?:\bhttps?:\/\/|\bwww\.[a-z0-9-]+\.|\[[^\]]+\]\([^)]+\)|(?:^|[\s("'(:,])\/[A-Za-z0-9][A-Za-z0-9._~\-/?#=&%]*)/i;
const ENCODED_LINK_PATTERN = /(?:%(?:2f|3a|3f|3d|2e|40|23|26)|https?%3a|www%2e)/i;

function hasRawOrEncodedLink(text) {
  const source = String(text ?? '');
  return RAW_LINK_PATTERN.test(source) || ENCODED_LINK_PATTERN.test(source);
}

function hasInternalReference(text, internalIds = []) {
  const source = String(text ?? '');
  if (INTERNAL_REFERENCE_PATTERN.test(source)) return true;
  if (SLUG_PATTERN.test(source)) return true;
  if (SLUG_COLON_PATTERN.test(source)) return true;
  for (const id of internalIds) {
    const value = String(id ?? '').trim();
    if (value.length < 2) continue;
    if (new RegExp(`\\b${escapeRegExp(value)}\\b`, 'i').test(source)) return true;
  }
  return false;
}

export function findBackstageLeaks(text, { internalIds = [] } = {}) {
  const source = String(text ?? '');
  if (!source.trim()) return [];
  const leaks = [];
  const normalized = normalizeForCheck(source);
  if (BACKSTAGE_ORIGIN_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(normalized);
  })) {
    leaks.push('origin');
  }
  if (
    BACKSTAGE_MODEL_PATTERNS.some((pattern) => {
      pattern.lastIndex = 0;
      return pattern.test(normalized);
    }) ||
    containsProviderOrQuotaMention(source)
  ) {
    leaks.push('model-or-provider');
  }
  if (containsProviderOrQuotaMention(source)) leaks.push('quota');
  if (hasInternalReference(source, internalIds)) leaks.push('internal-reference');
  if (RAW_LINK_PATTERN.test(source)) leaks.push('raw-link');
  if (ENCODED_LINK_PATTERN.test(source)) leaks.push('encoded-link');
  return [...new Set(leaks)];
}

export function containsBackstageMention(text, options = {}) {
  return findBackstageLeaks(text, options).length > 0;
}

export function removeBackstageSentences(text, options = {}) {
  const source = String(text ?? '').trim();
  if (!source) return '';
  const segments = source.match(/[^.!?…\n]+[.!?…]+(?:["')\]]+)?|[^.!?…\n]+$/g) ?? [source];
  const kept = segments
    .map((segment) => segment.trim())
    .filter((segment) => segment && !containsBackstageMention(segment, options));
  return kept.join(' ').trim();
}

export function sanitizeText(
  raw,
  { links = [], knownLinks = [], internalIds = [], internalTitles = [] } = {}
) {
  const outputLinks = [];
  for (const link of links) {
    if (link && typeof link === 'object') addLink(outputLinks, link.name, link.address);
  }

  let text = String(raw ?? '').replace(/\r\n/g, '\n');

  // Remove fenced code blocks (internal/backend code must not reach the visitor).
  text = text.replace(/```[\s\S]*?```/g, ' ');
  text = text.replace(/~~~[\s\S]*?~~~/g, ' ');
  text = text.replace(/`+/g, '');

  // Convert HTML anchors to page name + separated link.
  text = text.replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
    addLink(outputLinks, label, href);
    return cleanLinkName(label);
  });

  // Convert markdown links to page name + separated link. Encoded targets are
  // decoded only to match a known link; unknown encoded targets are dropped.
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_m, label, href) => {
    const name = cleanLinkName(label);
    let target = normalizeAddress(href);
    if (ENCODED_LINK_PATTERN.test(target)) {
      try {
        target = decodeURIComponent(target);
      } catch {
        return name;
      }
      const knownDecoded = knownLinks.find(
        (link) => link.address === target || decodeSafe(link.address) === target
      );
      if (knownDecoded) {
        addLink(outputLinks, knownDecoded.name, knownDecoded.address);
        return knownDecoded.name;
      }
      return name;
    }
    addLink(outputLinks, name, target);
    return name;
  });

  // Remove encoded URL/route fragments before bare URL handling.
  text = text.replace(/\b(?:https?|ftp)%3a%2f%2f[^\s<>)"']+/gi, ' ');
  text = text.replace(/[^\s<>)"']*%(?:2f|3a|2e)[^\s<>)"']*/gi, (token) => {
    let decoded = token;
    try {
      decoded = decodeURIComponent(token);
    } catch {
      return ' ';
    }
    const known = knownLinks.find((link) => link.address === decoded);
    if (known) {
      addLink(outputLinks, known.name, known.address);
      return known.name;
    }
    return ' ';
  });

  // Bare URLs: replace with a known page name when possible, otherwise remove.
  text = text.replace(/https?:\/\/[^\s<>)"']+/gi, (url) => {
    const known = knownLinks.find((link) => link.address === url);
    if (known) {
      addLink(outputLinks, known.name, known.address);
      return known.name;
    }
    return ' ';
  });

  // Remove any remaining HTML tags.
  text = text.replace(/<\/?[A-Za-z][^>]*>/g, ' ');

  // Loose routes (e.g. /pages/foo or /ajuda): use known name or remove.
  text = text.replace(/(^|[\s("'(:,])(\/[A-Za-z0-9][A-Za-z0-9._~\-/?#=&%]*)/g, (match, prefix, route) => {
    const known = knownLinks.find((link) => link.address === route);
    if (known) {
      addLink(outputLinks, known.name, known.address);
      return `${prefix}${known.name}`;
    }
    return prefix;
  });

  // Remove internal candidate identifiers, slugs, and known item ids.
  text = text.replace(/\b(?:qa|chunk|faq|doc|item)[:_-][A-Za-z0-9][A-Za-z0-9._-]*\b/gi, ' ');
  text = text.replace(/\b[a-z0-9]+(?:-[a-z0-9]+)+\s*:\s*/gi, ' ');
  text = text.replace(/\b(?:[a-z0-9]+-){2,}[a-z0-9]+\b/gi, ' ');
  for (const id of internalIds) {
    const value = String(id ?? '').trim();
    if (value.length < 2) continue;
    text = text.replace(new RegExp(`\\b${escapeRegExp(value)}\\b`, 'gi'), ' ');
  }

  // Remove internal labels and document-title prefixes used as line prefixes.
  text = text.replace(/^\s*(?:Documento|Pergunta|Resposta|Fonte|Item|Título|Titulo|Title|Source|QA|Chunk)\s*:\s*/gim, '');
  for (const title of internalTitles) {
    const value = String(title ?? '').trim();
    if (value.length < 2) continue;
    const escaped = escapeRegExp(value);
    const prefixPattern = new RegExp(`^\\s*["']?${escaped}["']?\\s*[:\\-–—]\\s*`, 'gim');
    text = text.replace(prefixPattern, '');
    text = text.replace(new RegExp(`["']?${escaped}["']?\\s*:\\s*`, 'gi'), ' ');
  }

  // Remove meta phrases that expose the base, FAQ, sources, or model as an
  // internal origin. Remaining backstage references are handled by the hard
  // final-output gate.
  let strippedMeta = false;
  const metaPatterns = [
    /(^|[.!?]\s+)(?:According to|Based on|Per|From)\s+(?:the\s+|our\s+|this\s+)?(?:model|provider|llm|knowledge\s+base|base|faq|frequently\s+asked\s+questions|sources?|documentation|docs?)[,:]?\s*(?:(?:says|states|indicates|shows|mentions|explains)\s+(?:that\s+)?)?/gi,
    /(^|[.!?]\s+)(?:De acordo com|Segundo|Conforme|Com base n[ao]|Na|Pela|Da|Nesta|Neste)\s+(?:a\s+|o\s+)?(?:base(?:\s+de\s+conhecimento)?|faq|perguntas\s+frequentes|fonte|fontes|documenta[cç][aã]o|documento|modelo|provedor|llm)[,:]?\s*(?:(?:diz|informa|afirma|indica|mostra|menciona|explica|revela|orienta|recomenda|sugere)\s+(?:que\s+)?)?/gi,
    /(^|[.!?]\s+)(?:A|O|Nossa|Nosso|Esta|Este|The|Our|This)\s+(?:base(?:\s+de\s+conhecimento)?|faq|fonte|fontes|source|sources|modelo|model|provedor|provider|llm)(?:\s+de\s+(?:modelo|modelos|linguagem|ia|ai))?\s+(?:diz|informa|afirma|indica|mostra|menciona|explica|revela|orienta|recomenda|sugere|respondeu|disse|informou|afirmou|confirmou|garantiu|falhou|funciona|says|states|indicates|shows|mentions|explains|confirmed|failed)\s*[:,]?\s*(?:que\s+|that\s+)?/gi,
    /(^|[.!?]\s+)(?:A|O|The|Our)\s+(?:base|faq|fonte|source|modelo|model|provedor|provider|llm)\s*[:\-–—]\s*/gi,
    /\b(?:de acordo com|segundo|conforme|com base n[ao]|according to|per|based on)\s+(?:a\s+|o\s+|the\s+|our\s+)?(?:base(?:\s+de\s+conhecimento)?|faq|perguntas\s+frequentes|fonte|fontes|source|sources|modelo|model|provedor|provider|llm)\b[,:]?\s*/gi,
    /\b(?:do|da|dos|das|de|o|a|os|as|the|our|this|um|uma|via|by|from|through|pelo|pela|com)\s+(?:modelo|modelos|model|models|provedor|provedores|provider|providers|llm|openai|anthropic|gemini|google\s+ai|groq|mistral|openrouter|opencode(?:[- ]?go)?|gpt(?:-[a-z0-9.]+)?|chatgpt|claude)\b\s*/gi,
    /\b(?:modelo|modelos|model|models|provedor|provedores|provider|providers|llm|openai|anthropic|gemini|google\s+ai|groq|mistral|openrouter|opencode(?:[- ]?go)?|gpt(?:-[a-z0-9.]+)?|chatgpt|claude)\b\s*/gi,
    /\b(?:base(?:\s+de\s+conhecimento)?|faq|perguntas\s+frequentes|fontes?|sources?)\b\s*/gi
  ];
  for (const pattern of metaPatterns) {
    text = text.replace(pattern, (match, prefix) => {
      strippedMeta = true;
      return typeof prefix === 'string' ? prefix : '';
    });
  }
  if (strippedMeta) {
    text = text.trimStart().replace(/^([a-zà-ÿ])/, (_m, letter) => letter.toUpperCase());
  }

  // Remove empty placeholders such as "( )" and soften absolute promises.
  text = text.replace(/\(\s*\)/g, ' ');
  text = text.replace(/\(\s*[-–—,;:.]+\s*\)/g, ' ');
  text = softenAbsolutePromises(text);

  // Remove raw markup characters.
  text = text
    .replace(/\*\*|__|~~/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '')
    .replace(/^\s{0,3}\d+\.\s+/gm, '')
    .replace(/[*\[\]#]/g, '')
    .replace(/[{}]/g, '')
    .replace(/\|/g, ' ');

  // Collapse whitespace while preserving paragraph breaks and clean dangling
  // separators left by removed identifiers or meta phrases.
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^[\s:;,\-–—]+/g, '')
    .replace(/([.!?])\1+/g, '$1')
    .trim();

  if (text) {
    text = text.replace(/[,;:]\s*$/, '');
    if (!/[.!?…)"']$/.test(text)) {
      text = `${text}.`;
    } else if (/["']$/.test(text) && !/[.!?…]["']$/.test(text)) {
      text = `${text.slice(0, -1)}.${text.slice(-1)}`;
    }
  }

  return { text, links: outputLinks };
}

export function collectKnownLinks(base) {
  const links = [];
  for (const item of [...(base.qa ?? []), ...(base.chunks ?? [])]) {
    for (const link of item.links ?? []) {
      if (link && typeof link === 'object') addLink(links, link.name, link.address);
    }
  }
  return links;
}

export function extractKnownLinksFromBase(base) {
  const links = collectKnownLinks(base);
  const linkPattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  for (const item of [...(base.qa ?? []), ...(base.chunks ?? [])]) {
    const text = item.answer ?? item.text ?? '';
    let match;
    while ((match = linkPattern.exec(text)) !== null) {
      addLink(links, match[1], match[2]);
    }
  }
  return links;
}
