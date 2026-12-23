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

  // Convert markdown links to page name + separated link.
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_m, label, href) => {
    const name = cleanLinkName(label);
    addLink(outputLinks, name, href);
    return name;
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

  // Remove meta phrases that expose the base as an internal source.
  let strippedMeta = false;
  const metaPatterns = [
    /(^|[.!?]\s+)(?:According to|Based on|Per)\s+(?:the\s+)?(?:knowledge\s+)?base[,:]?\s*/gi,
    /(^|[.!?]\s+)(?:De acordo com|Segundo|Conforme|Com base n[ao]|Na|Pela)\s+(?:a\s+)?base(?:\s+de\s+conhecimento)?[,:]?\s*/gi,
    /(^|[.!?]\s+)A\s+base(?:\s+de\s+conhecimento)?\s+(?:diz|informa|afirma|indica|mostra|menciona)\s+(?:que\s+)?/gi,
    /(^|[.!?]\s+)The\s+base(?:\s+of\s+knowledge)?\s+(?:says|states|indicates|shows|mentions)\s+(?:that\s+)?/gi,
    /(^|[.!?]\s+)A\s+base\s+diz\s*[:,]?\s*/gi,
    /(^|[.!?]\s+)The\s+base\s+says\s*[:,]?\s*/gi
  ];
  for (const pattern of metaPatterns) {
    text = text.replace(pattern, (match, prefix) => {
      strippedMeta = true;
      return prefix;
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

  // Collapse whitespace while preserving paragraph breaks.
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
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
