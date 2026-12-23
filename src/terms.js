import { stripAccents } from './normalizer.js';

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function flexibleTermPattern(term) {
  const spaced = String(term)
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  const parts = spaced
    .split(/[\s\-_]+/)
    .filter(Boolean)
    .map((part) => escapeRegExp(stripAccents(part)));
  if (parts.length === 0) return null;
  // Allow the canonical spacing, no spacing, or spaces/hyphens between parts.
  const joined = parts.join('[\\s_-]*');
  return new RegExp(joined, 'gi');
}

function canonicalTerms({ terms, synonyms }) {
  const found = new Map();
  const add = (term) => {
    const trimmed = String(term ?? '').trim();
    if (!trimmed) return;
    const key = stripAccents(trimmed).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (key.length < 3) return;
    if (!found.has(key)) found.set(key, trimmed);
  };

  if (Array.isArray(terms)) {
    for (const entry of terms) {
      if (typeof entry === 'string') add(entry);
      else if (entry && typeof entry === 'object') add(entry.term ?? entry.name);
    }
  } else if (terms && typeof terms === 'object') {
    for (const entry of terms.product ?? []) {
      if (typeof entry === 'string') add(entry);
      else if (entry && typeof entry === 'object') add(entry.term ?? entry.name);
    }
    for (const key of Object.keys(terms.synonyms ?? {})) add(key);
  }
  if (synonyms && typeof synonyms === 'object') {
    for (const key of Object.keys(synonyms)) add(key);
  }
  return [...found.values()];
}

function collectVariants(text, term) {
  if (!text) return [];
  const pattern = flexibleTermPattern(term);
  if (!pattern) return [];
  const variants = new Set();
  let match;
  while ((match = pattern.exec(text)) !== null) {
    variants.add(match[0].trim());
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
  }
  return [...variants];
}

function formatContextText(context) {
  if (!context) return '';
  if (typeof context === 'string') return context;
  if (typeof context !== 'object') return '';
  const parts = [];
  if (typeof context.text === 'string') parts.push(context.text);
  if (typeof context.topic === 'string') parts.push(context.topic);
  if (typeof context.summary === 'string') parts.push(context.summary);
  else if (context.summary && typeof context.summary === 'object') {
    parts.push(context.summary.topic ?? '', context.summary.level ?? '');
  }
  const interactions = Array.isArray(context.interactions)
    ? context.interactions
    : Array.isArray(context.recent)
      ? context.recent
      : [];
  for (const interaction of interactions) {
    if (typeof interaction === 'string') parts.push(interaction);
    else if (interaction && typeof interaction === 'object') {
      parts.push(
        interaction.question ?? '',
        interaction.answer ?? '',
        interaction.text ?? '',
        interaction.content ?? ''
      );
    }
  }
  return parts.filter(Boolean).join('\n');
}

export function detectTermInconsistencies({ terms, synonyms, termContext, base, context }) {
  const warnings = [];
  const canonical = canonicalTerms({ terms, synonyms });
  if (canonical.length === 0) return warnings;

  const contextText = [termContext ?? '', formatContextText(context)].filter(Boolean).join('\n');
  const baseText = [
    ...(base.qa ?? []).flatMap((item) => [item.question, item.answer, item.topic]),
    ...(base.chunks ?? []).flatMap((chunk) => [chunk.title, chunk.theme, chunk.text])
  ]
    .filter(Boolean)
    .join('\n');

  for (const term of canonical) {
    const canonicalVariant = term;
    const contextVariants = collectVariants(contextText, term).filter(
      (variant) => variant.toLowerCase() !== canonicalVariant.toLowerCase() ||
        variant !== canonicalVariant
    );
    const baseVariants = collectVariants(baseText, term);
    const nonCanonicalContext = contextVariants.filter((variant) => variant !== canonicalVariant);
    const nonCanonicalBase = baseVariants.filter((variant) => variant !== canonicalVariant);

    if (nonCanonicalContext.length > 0 || nonCanonicalBase.length > 0) {
      const variants = [...new Set([canonicalVariant, ...baseVariants, ...contextVariants])];
      const differing = variants.filter((variant) => variant !== canonicalVariant);
      if (differing.length > 0) {
        warnings.push({
          type: 'termo-inconsistente',
          term: canonicalVariant,
          variants,
          message: `Termo "${canonicalVariant}" aparece com grafias diferentes: ${variants.join(', ')}.`
        });
      }
    }
  }

  return warnings;
}
