import { normalizeText, tokensMatch } from './normalizer.js';
import { stringSimilarity } from './similarity.js';
import { sanitizeText } from './sanitize.js';

function tokenCoverage(queryTokens, targetTokens) {
  if (queryTokens.length === 0) return 0;
  let count = 0;
  for (const token of queryTokens) {
    if (targetTokens.some((other) => tokensMatch(token, other))) count += 1;
  }
  return count / queryTokens.length;
}

function jaccard(a, b) {
  if (a.length === 0 && b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function findDirectQA({ queryNorm, queryTokens, candidates }) {
  let best = null;
  for (const candidate of candidates) {
    if (candidate.type !== 'qa') continue;
    const item = candidate.item;
    const coverage = tokenCoverage(queryTokens, item.questionTokens);
    const reverseCoverage = tokenCoverage(item.questionTokens, queryTokens);
    const stringSim = stringSimilarity(queryNorm, item.questionNorm);
    const jac = jaccard(queryTokens, item.questionTokens);
    const combined = 0.58 * coverage + 0.22 * stringSim + 0.2 * jac;
    const isDirect =
      (coverage >= 0.8 && combined >= 0.7) ||
      (stringSim >= 0.86 && coverage >= 0.6) ||
      (queryTokens.length > 0 && coverage === 1 && reverseCoverage >= 0.6 && combined >= 0.66);

    if (isDirect) {
      const record = { ...candidate, directScore: combined, directCoverage: coverage };
      if (!best || record.directScore > best.directScore) best = record;
    }
  }
  return best;
}

export function findDirectChunk({ queryNorm, queryTokens, candidates }) {
  let best = null;
  for (const candidate of candidates) {
    if (candidate.type !== 'chunk') continue;
    const chunk = candidate.item;
    const coverage = tokenCoverage(queryTokens, chunk.textTokens);
    const titleCoverage = tokenCoverage(queryTokens, chunk.titleTokens);
    const phraseMatch =
      queryNorm.length >= 4 &&
      (chunk.textNorm.includes(queryNorm) || chunk.titleNorm.includes(queryNorm));
    const combinedCoverage = Math.max(coverage, titleCoverage);
    const isDirect =
      phraseMatch ||
      (combinedCoverage >= 0.75 && candidate.bodyScore >= 0.55) ||
      (combinedCoverage === 1 && queryTokens.length >= 2);

    if (isDirect) {
      const record = {
        ...candidate,
        directScore: candidate.score + (phraseMatch ? 0.5 : 0),
        directCoverage: combinedCoverage
      };
      if (!best || record.directScore > best.directScore) best = record;
    }
  }
  return best;
}

function coveredTokens(picks) {
  const covered = [];
  for (const pick of picks) {
    const tokens = candidateTokens(pick);
    for (const token of tokens) {
      if (!covered.some((existing) => tokensMatch(existing, token))) covered.push(token);
    }
  }
  return covered;
}

function candidateTokens(candidate) {
  if (candidate.type === 'qa') {
    return [...candidate.item.questionTokens, ...candidate.item.answerTokens];
  }
  return candidate.item.textTokens;
}

function contributesNew(candidate, currentCovered, queryTokens) {
  const tokens = candidateTokens(candidate);
  return queryTokens.some(
    (queryToken) =>
      tokens.some((token) => tokensMatch(queryToken, token)) &&
      !currentCovered.some((covered) => tokensMatch(queryToken, covered))
  );
}

export function findCombinedAnswer({ queryTokens, candidates }) {
  if (queryTokens.length < 2) return null;

  const usable = candidates.filter((candidate) => {
    const tokens = candidateTokens(candidate);
    const coverage = tokenCoverage(queryTokens, tokens);
    return coverage >= 0.25 && candidate.score >= 0.25;
  });

  if (usable.length < 2) return null;

  const picks = [];
  let covered = [];

  for (const candidate of usable) {
    if (picks.length >= 3) break;
    const tokens = candidateTokens(candidate);
    const overlap = tokenCoverage(tokens, covered);
    const newCoverage = contributesNew(candidate, covered, queryTokens);
    if (picks.length === 0) {
      const queryCoverage = tokenCoverage(queryTokens, tokens);
      if (queryCoverage >= 0.25) {
        picks.push(candidate);
        covered = coveredTokens(picks);
      }
      continue;
    }
    if (newCoverage && overlap < 0.75) {
      picks.push(candidate);
      covered = coveredTokens(picks);
    }
  }

  if (picks.length < 2 || picks.length > 3) return null;
  const unionCoverage = tokenCoverage(queryTokens, covered);
  if (unionCoverage < 0.85) return null;

  // Every pick must contribute at least one query token.
  for (const pick of picks) {
    const others = picks.filter((entry) => entry !== pick);
    const otherCovered = coveredTokens(others);
    if (!contributesNew(pick, otherCovered, queryTokens)) return null;
  }

  return { picks, coverage: unionCoverage };
}

function labelForCandidate(candidate) {
  if (candidate.type === 'qa') {
    return candidate.item.topic || candidate.item.question;
  }
  return candidate.item.title || candidate.item.theme || 'Informacao';
}

export function formatCombinedAnswer(picks, knownLinks = []) {
  const parts = [];
  const links = [];
  for (const pick of picks) {
    const label = labelForCandidate(pick);
    const rawText = pick.type === 'qa' ? pick.item.answer : pick.item.text;
    const cleaned = sanitizeText(rawText, {
      links: pick.item.links ?? [],
      knownLinks
    });
    for (const link of cleaned.links) {
      if (!links.some((existing) => existing.address === link.address && existing.name === link.name)) {
        links.push(link);
      }
    }
    parts.push(`${label}: ${cleaned.text}`);
  }
  return sanitizeText(parts.join('\n\n'), { links, knownLinks });
}

export function answerDirect({ queryNorm, queryTokens, candidates, knownLinks }) {
  const qa = findDirectQA({ queryNorm, queryTokens, candidates });
  if (qa) {
    const cleaned = sanitizeText(qa.item.answer, {
      links: qa.item.links ?? [],
      knownLinks
    });
    return {
      match: 'qa',
      text: cleaned.text,
      links: cleaned.links,
      items: [{ type: 'qa', id: qa.item.id, question: qa.item.question, topic: qa.item.topic }]
    };
  }

  const chunk = findDirectChunk({ queryNorm, queryTokens, candidates });
  if (chunk) {
    const cleaned = sanitizeText(chunk.item.text, {
      links: chunk.item.links ?? [],
      knownLinks
    });
    return {
      match: 'chunk',
      text: cleaned.text,
      links: cleaned.links,
      items: [{ type: 'chunk', id: chunk.item.id, title: chunk.item.title, theme: chunk.item.theme }]
    };
  }

  const combined = findCombinedAnswer({ queryTokens, candidates });
  if (combined) {
    const cleaned = formatCombinedAnswer(combined.picks, knownLinks);
    return {
      match: 'combined',
      text: cleaned.text,
      links: cleaned.links,
      items: combined.picks.map((pick) => ({
        type: pick.type,
        id: pick.item.id,
        label: labelForCandidate(pick)
      }))
    };
  }

  return null;
}
