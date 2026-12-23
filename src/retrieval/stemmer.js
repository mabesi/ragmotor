import { stripAccents } from '../normalizer.js';

function normalizeForStemming(value) {
  return stripAccents(String(value ?? ''))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Conservative Portuguese stemmer used only as a matching key.
 * It never rewrites stored answers, questions, product terms, or output text.
 */
export function stemPortuguese(token, protectedTerms) {
  const normalized = normalizeForStemming(token);
  if (!normalized) return '';
  if (protectedTerms && (protectedTerms.has(normalized) || protectedTerms instanceof Set && protectedTerms.has(token))) {
    return normalized;
  }
  if (normalized.length < 5 || /\d/.test(normalized)) return normalized;

  let stem = normalized;

  // Normalize common plural forms before suffix reduction.
  if (stem.endsWith('oes') && stem.length > 5) {
    stem = `${stem.slice(0, -3)}ao`;
  } else if (stem.endsWith('aes') && stem.length > 5) {
    stem = `${stem.slice(0, -3)}ao`;
  } else if (stem.endsWith('ais') && stem.length > 5) {
    stem = `${stem.slice(0, -3)}al`;
  } else if (stem.endsWith('eis') && stem.length > 5) {
    stem = `${stem.slice(0, -3)}el`;
  } else if (stem.endsWith('ns') && stem.length > 5) {
    stem = `${stem.slice(0, -2)}m`;
  } else if (stem.endsWith('s') && !stem.endsWith('ss') && stem.length > 5) {
    stem = stem.slice(0, -1);
  }

  // Normalize verb/noun families to a canonical form, then remove the ending.
  stem = stem
    .replace(/xao$/, 'ct')
    .replace(/xoes$/, 'ct')
    .replace(/acao$/, 'ar')
    .replace(/icao$/, 'ir')
    .replace(/amento$/, 'ar')
    .replace(/imento$/, 'er')
    .replace(/atura$/, 'ar')
    .replace(/ado$/, 'ar')
    .replace(/ada$/, 'ar')
    .replace(/ido$/, 'ir')
    .replace(/ida$/, 'ir')
    .replace(/ando$/, 'ar')
    .replace(/endo$/, 'er')
    .replace(/indo$/, 'ir');

  if (stem.length >= 6) {
    if (stem.endsWith('ar') || stem.endsWith('er') || stem.endsWith('ir')) {
      stem = stem.slice(0, -2);
    } else if (stem.endsWith('o')) {
      stem = stem.slice(0, -1);
    }
  }
  if (stem.length >= 5 && stem.endsWith('e')) {
    stem = stem.slice(0, -1);
  }

  return stem;
}

export function buildProtectedTermSet(terms, synonyms) {
  const protectedTerms = new Set();
  const add = (value) => {
    const normalized = normalizeForStemming(value);
    if (normalized) protectedTerms.add(normalized);
  };
  if (Array.isArray(terms)) {
    for (const entry of terms) {
      if (typeof entry === 'string') add(entry);
      else if (entry && typeof entry === 'object') {
        add(entry.term ?? entry.name);
        for (const synonym of entry.synonyms ?? []) add(synonym);
      }
    }
  } else if (terms && typeof terms === 'object') {
    for (const entry of terms.product ?? []) {
      if (typeof entry === 'string') add(entry);
      else if (entry && typeof entry === 'object') {
        add(entry.term ?? entry.name);
        for (const synonym of entry.synonyms ?? []) add(synonym);
      }
    }
  }
  if (synonyms && typeof synonyms === 'object') {
    for (const [key, values] of Object.entries(synonyms)) {
      add(key);
      const list = Array.isArray(values) ? values : [values];
      for (const value of list) add(value);
    }
  }
  return protectedTerms;
}
