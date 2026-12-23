import { normalizeWord, stripAccents } from './normalizer.js';

export function normalizeComparable(value) {
  return stripAccents(String(value ?? ''))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function damerauLevenshtein(a, b) {
  const s = String(a ?? '');
  const t = String(b ?? '');
  const n = s.length;
  const m = t.length;
  if (n === 0) return m;
  if (m === 0) return n;

  const maxDist = Math.max(n, m);
  const matrix = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= m; j += 1) matrix[0][j] = j;

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      let value = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        value = Math.min(value, matrix[i - 2][j - 2] + 1);
      }
      matrix[i][j] = value;
    }
  }
  return matrix[n][m] <= maxDist ? matrix[n][m] : maxDist;
}

export function phoneticKey(value) {
  let word = normalizeComparable(value);
  if (!word) return '';
  word = word
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'x')
    .replace(/lh/g, 'l')
    .replace(/nh/g, 'n')
    .replace(/ss/g, 's')
    .replace(/sc(?=[ei])/g, 's')
    .replace(/xc(?=[ei])/g, 's')
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/gu(?=[ei])/g, 'g')
    .replace(/c(?=[ei])/g, 's')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/q/g, 'k')
    .replace(/z/g, 's')
    .replace(/x/g, 's')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/h/g, '')
    .replace(/([a-z0-9])\1+/g, '$1');
  return word;
}

function splitCamelParts(original) {
  const raw = String(original ?? '').replace(/[^A-Za-z0-9]+/g, ' ').trim();
  if (!raw) return [];
  const camelParts = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => normalizeComparable(part));
  if (camelParts.length > 1) return camelParts;
  return splitPseudoSyllables(normalizeComparable(raw));
}

function splitPseudoSyllables(word) {
  const chunks = String(word ?? '').match(/[^aeiou]*[aeiou]+(?:[mn]|[rl]|s(?=$|[^aeiou]))?|[^aeiou]+/g);
  return chunks && chunks.length > 0 ? chunks : [word];
}

function swappedParts(target, parts) {
  if (parts.length < 2 || parts.length > 4) return false;
  const targetParts = parts.map((part) => part.length);
  if (target.length !== targetParts.reduce((sum, size) => sum + size, 0)) return false;

  const permutations = [];
  const visit = (current, remaining) => {
    if (remaining.length === 0) {
      permutations.push(current.join(''));
      return;
    }
    for (let i = 0; i < remaining.length; i += 1) {
      visit(
        [...current, remaining[i]],
        [...remaining.slice(0, i), ...remaining.slice(i + 1)]
      );
    }
  };
  visit([], parts);
  return permutations.some((permutation) => permutation !== parts.join('') && permutation === target);
}

export function syllableSwapScore(target, term) {
  const normalizedTarget = normalizeComparable(target);
  const normalizedTerm = normalizeComparable(term);
  if (!normalizedTarget || !normalizedTerm) return 0;
  if (normalizedTarget === normalizedTerm) return 1;
  const parts = splitCamelParts(term);
  if (parts.length > 1 && swappedParts(normalizedTarget, parts)) return 0.98;

  const targetParts = splitPseudoSyllables(normalizedTarget);
  const termParts = splitPseudoSyllables(normalizedTerm);
  if (targetParts.length === termParts.length && targetParts.length > 1) {
    const sortedTarget = [...targetParts].sort();
    const sortedTerm = [...termParts].sort();
    const sameMultiset = sortedTarget.every((part, index) => part === sortedTerm[index]);
    if (sameMultiset && normalizedTarget !== normalizedTerm) return 0.94;
  }
  return 0;
}

export function stringSimilarity(a, b) {
  const left = normalizeComparable(a);
  const right = normalizeComparable(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  const maxLen = Math.max(left.length, right.length);
  const distance = damerauLevenshtein(left, right);
  const editScore = Math.max(0, 1 - distance / maxLen);
  const leftPhon = phoneticKey(left);
  const rightPhon = phoneticKey(right);
  const phonMax = Math.max(leftPhon.length, rightPhon.length);
  const phonScore =
    phonMax === 0 ? 0 : Math.max(0, 1 - damerauLevenshtein(leftPhon, rightPhon) / phonMax);
  const base = 0.65 * editScore + 0.35 * phonScore;
  const swap = Math.max(syllableSwapScore(left, b), syllableSwapScore(right, a));
  return Math.max(base, swap);
}

export function thresholdForLength(length) {
  if (length <= 3) return 0.9;
  if (length <= 5) return 0.8;
  return 0.78;
}

export function matchCandidates(token, candidates, options = {}) {
  const normalizedToken = normalizeComparable(token);
  if (!normalizedToken) return { tie: false, best: null, options: [], layer: 'none' };
  const threshold = options.threshold ?? thresholdForLength(normalizedToken.length);
  const tieEpsilon = options.tieEpsilon ?? 0.06;

  const scored = [];
  for (const candidate of candidates) {
    const termNorm = candidate.normalized ?? normalizeComparable(candidate.term);
    if (!termNorm) continue;
    if (termNorm === normalizedToken) {
      return {
        tie: false,
        best: { ...candidate, normalized: termNorm, score: 1, exact: true },
        options: [],
        layer: candidate.layer ?? 'exact'
      };
    }
    const lengthDelta = Math.abs(termNorm.length - normalizedToken.length);
    const maxLen = Math.max(termNorm.length, normalizedToken.length);
    if (lengthDelta > Math.max(2, Math.ceil(maxLen * 0.4))) continue;
    const score = stringSimilarity(token, candidate.term ?? termNorm);
    if (score >= threshold) {
      scored.push({ ...candidate, normalized: termNorm, score });
    }
  }

  if (scored.length === 0) return { tie: false, best: null, options: [], layer: 'none' };
  scored.sort((a, b) => b.score - a.score || a.term.localeCompare(b.term));

  const unique = [];
  for (const item of scored) {
    if (!unique.some((existing) => existing.normalized === item.normalized && existing.term === item.term)) {
      unique.push(item);
    }
  }

  const best = unique[0];
  const second = unique[1];
  if (second && best.score - second.score <= tieEpsilon) {
    const tied = unique.filter((item) => best.score - item.score <= tieEpsilon);
    return {
      tie: true,
      best,
      options: tied.slice(0, 4),
      layer: 'similarity'
    };
  }
  return { tie: false, best, options: [], layer: 'similarity' };
}

export { normalizeWord };
