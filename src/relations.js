export const DIRECT_RELATION_TYPES = Object.freeze([
  'equivalent',
  'morphological',
  'abbreviation',
  'spelling_variant'
]);

export const RETRIEVAL_ONLY_RELATION_TYPES = Object.freeze([
  'related',
  'broader',
  'narrower',
  'opposite'
]);

export const RELATION_TYPES = Object.freeze([
  ...DIRECT_RELATION_TYPES,
  ...RETRIEVAL_ONLY_RELATION_TYPES
]);

const DIRECT_RELATION_SET = new Set(DIRECT_RELATION_TYPES);
const RETRIEVAL_ONLY_SET = new Set(RETRIEVAL_ONLY_RELATION_TYPES);

const RELATION_BASE_WEIGHTS = Object.freeze({
  equivalent: 0.98,
  morphological: 0.96,
  abbreviation: 0.98,
  spelling_variant: 0.94,
  related: 0.72,
  broader: 0.68,
  narrower: 0.68,
  opposite: 0.3
});

const RELATION_ALIASES = Object.freeze({
  equivalente: 'equivalent',
  equivalencia: 'equivalent',
  paraphrase: 'equivalent',
  parafrase: 'equivalent',
  morfologica: 'morphological',
  morfologico: 'morphological',
  morphological: 'morphological',
  abreviacao: 'abbreviation',
  abreviatura: 'abbreviation',
  abbreviation: 'abbreviation',
  variacao_ortografica: 'spelling_variant',
  variante_ortografica: 'spelling_variant',
  ortografica: 'spelling_variant',
  spelling: 'spelling_variant',
  spelling_variant: 'spelling_variant',
  relacionado: 'related',
  relacionada: 'related',
  related: 'related',
  mais_amplo: 'broader',
  amplo: 'broader',
  ampla: 'broader',
  broader: 'broader',
  mais_estreito: 'narrower',
  estreito: 'narrower',
  estreita: 'narrower',
  narrower: 'narrower',
  oposto: 'opposite',
  oposta: 'opposite',
  contrario: 'opposite',
  contraria: 'opposite',
  opposite: 'opposite'
});

export function normalizeRelationType(value, defaultType = 'equivalent') {
  if (typeof value !== 'string' || !value.trim()) return defaultType;
  const key = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
  return RELATION_ALIASES[key] ?? (RELATION_TYPES.includes(key) ? key : defaultType);
}

export function normalizeRelationConfidence(value, defaultConfidence = 1) {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return defaultConfidence;
  return Math.min(1, Math.max(0, number));
}

export function isDirectRelationType(type) {
  return DIRECT_RELATION_SET.has(normalizeRelationType(type));
}

export function isRetrievalOnlyRelationType(type) {
  return RETRIEVAL_ONLY_SET.has(normalizeRelationType(type));
}

export function relationBaseWeight(type) {
  const normalized = normalizeRelationType(type);
  return RELATION_BASE_WEIGHTS[normalized] ?? RELATION_BASE_WEIGHTS.equivalent;
}

export function relationWeight(type, confidence = 1) {
  const normalized = normalizeRelationType(type);
  const clamped = normalizeRelationConfidence(confidence, 1);
  return relationBaseWeight(normalized) * clamped;
}

export function normalizeRelationObject(entry, options = {}) {
  const {
    defaultType = 'equivalent',
    defaultConfidence = 1,
    untypedWeight = 0.98,
    textKeys = ['term', 'text', 'synonym', 'alias', 'value', 'word', 'question', 'pergunta', 'name']
  } = options;
  if (typeof entry === 'string') {
    const text = entry.trim();
    if (!text) return null;
    const relationType = normalizeRelationType(defaultType);
    return {
      text,
      relationType,
      confidence: normalizeRelationConfidence(defaultConfidence, 1),
      directAuthorized: isDirectRelationType(relationType),
      weight: untypedWeight,
      typed: false
    };
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  let text = '';
  for (const key of textKeys) {
    if (typeof entry[key] === 'string' && entry[key].trim()) {
      text = entry[key].trim();
      break;
    }
  }
  if (!text) return null;
  const relationType = normalizeRelationType(
    entry.type ?? entry.relation ?? entry.relationType ?? entry.relacao ?? defaultType
  );
  const confidence = normalizeRelationConfidence(
    entry.confidence ?? entry.score ?? entry.weight ?? defaultConfidence,
    defaultConfidence
  );
  return {
    text,
    relationType,
    confidence,
    directAuthorized: isDirectRelationType(relationType),
    weight: relationWeight(relationType, confidence),
    typed: true
  };
}
