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

export function sanitizeText(raw, { links = [], knownLinks = [] } = {}) {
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
