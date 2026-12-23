import { normalizeText, tokenize } from './normalizer.js';
import { sanitizeText } from './sanitize.js';
import { hasDiscriminativeMatch } from './retrieval/evidence.js';
import { stemPortuguese } from './retrieval/stemmer.js';

function normalizedAnswerKey(candidate) {
  if (candidate.type === 'qa') {
    return candidate.item.answerNormFull ?? normalizeText(candidate.item.answer);
  }
  return candidate.item.textNormFull ?? normalizeText(candidate.item.text);
}

function isSameItem(a, b) {
  return a.type === b.type && a.item.id === b.item.id;
}

function isDuplicateSameAnswer(a, b) {
  const keyA = normalizedAnswerKey(a);
  const keyB = normalizedAnswerKey(b);
  return Boolean(keyA && keyB && keyA === keyB);
}

export function findExactQA(queryPhrase, base) {
  const normalizedQuery = normalizeText(queryPhrase);
  if (!normalizedQuery || !base?.qa) return null;
  for (const item of base.qa) {
    if (item.questionNormFull === normalizedQuery) return item;
    if (Array.isArray(item.aliasNorms) && item.aliasNorms.includes(normalizedQuery)) return item;
  }
  return null;
}

export function findCompetitor(top, candidates) {
  for (const candidate of candidates) {
    if (candidate === top || isSameItem(candidate, top)) continue;
    if (isDuplicateSameAnswer(candidate, top)) continue;
    return candidate;
  }
  return null;
}

export function computeMargin(top, competitor, retrieval) {
  if (!competitor) {
    return {
      delta: null,
      ratio: null,
      pass: true,
      competitorId: null,
      competitorScore: null
    };
  }
  const delta = top.score - competitor.score;
  const ratio = competitor.score > 0 ? top.score / competitor.score : Number.POSITIVE_INFINITY;
  const pass = delta >= retrieval.directMarginDelta && ratio >= retrieval.directMarginRatio;
  return {
    delta,
    ratio: Number.isFinite(ratio) ? ratio : null,
    pass,
    competitorId: competitor.item.id,
    competitorScore: competitor.score
  };
}

function isMultiPartQuery(queryPhrase, rawQuestion) {
  const source = typeof rawQuestion === 'string' && rawQuestion.trim() ? rawQuestion : queryPhrase;
  if (!source) return false;
  if (/[,;]/.test(source)) return true;
  return /\s+e\s+/i.test(source);
}

function candidateTermContributions(candidate) {
  const map = new Map();
  for (const matched of candidate.matchedTerms ?? []) {
    const contribution = (matched.idf ?? 0) * (matched.weight ?? 0);
    const existing = map.get(matched.termIndex) ?? 0;
    if (contribution > existing) map.set(matched.termIndex, contribution);
  }
  return map;
}

function splitQuestionParts(rawQuestion, queryTerms = []) {
  const source = typeof rawQuestion === 'string' ? rawQuestion : '';
  const rawParts = source
    .split(/\s+e\s+|[,;]/i)
    .map((part) => part.trim())
    .filter(Boolean);
  if (rawParts.length < 2) return [];
  const surfaceToIndices = new Map();
  const stemToIndices = new Map();
  queryTerms.forEach((term, index) => {
    if (!surfaceToIndices.has(term.surface)) surfaceToIndices.set(term.surface, []);
    surfaceToIndices.get(term.surface).push(index);
    if (!stemToIndices.has(term.stem)) stemToIndices.set(term.stem, []);
    stemToIndices.get(term.stem).push(index);
  });
  const parts = [];
  for (const rawPart of rawParts) {
    const indices = new Set();
    for (const token of tokenize(rawPart)) {
      for (const index of surfaceToIndices.get(token) ?? []) indices.add(index);
      for (const index of stemToIndices.get(stemPortuguese(token)) ?? []) indices.add(index);
    }
    if (indices.size > 0) parts.push([...indices]);
  }
  return parts.length >= 2 ? parts : [];
}

function partCoverage(candidate, partTermIndices, queryTerms) {
  if (!partTermIndices || partTermIndices.length === 0) return 0;
  const matched = new Set((candidate.matchedTerms ?? []).map((entry) => entry.termIndex));
  const hit = partTermIndices.filter((index) => matched.has(index)).length;
  return hit / partTermIndices.length;
}

function selectCombinedCandidates(candidates, queryPhrase, retrieval, rawQuestion, queryTerms = []) {
  if (!isMultiPartQuery(queryPhrase, rawQuestion)) return null;
  const parts = splitQuestionParts(rawQuestion ?? queryPhrase, queryTerms);
  if (parts.length < 2) return null;
  const usable = candidates.filter(
    (candidate) =>
      !candidate.weakFuzzy &&
      !candidate.weakFuzzyStem &&
      candidate.weightedCoverage >= 0.3 &&
      candidate.score >= retrieval.minEvidenceFloor &&
      (hasDiscriminativeMatch(candidate) || candidate.phraseMatch) &&
      parts.some((part) => partCoverage(candidate, part, queryTerms) >= 0.5)
  );
  if (usable.length < 2) return null;

  const totalQueryIdf = usable[0].totalQueryIdf ?? 0;
  if (totalQueryIdf <= 0) return null;

  const picks = [];
  const covered = new Map();

  const unionPartCoverage = (pickList, part) => {
    const union = new Set();
    for (const pick of pickList) {
      for (const matched of pick.matchedTerms ?? []) {
        if (part.includes(matched.termIndex)) union.add(matched.termIndex);
      }
    }
    return union.size / part.length;
  };

  while (picks.length < 3) {
    const allPartsCovered =
      picks.length >= 2 && parts.every((part) => unionPartCoverage(picks, part) >= 0.5);
    if (allPartsCovered) break;

    let best = null;
    let bestGain = 0;
    for (const candidate of usable) {
      if (picks.includes(candidate)) continue;
      if (picks.length >= 2 && picks.length >= parts.length) break;
      const contributions = candidateTermContributions(candidate);
      let newWeight = 0;
      let overlapWeight = 0;
      for (const [termIndex, contribution] of contributions.entries()) {
        const already = covered.get(termIndex) ?? 0;
        if (already > 0) overlapWeight += contribution;
        else newWeight += contribution;
      }
      if (newWeight <= 0) continue;
      const advancesUncoveredPart = parts.some(
        (part) =>
          unionPartCoverage(picks, part) < 0.5 && partCoverage(candidate, part, queryTerms) >= 0.5
      );
      const gain =
        newWeight -
        0.35 * overlapWeight +
        (advancesUncoveredPart ? 0.15 * newWeight : 0) +
        0.02 * Math.min(candidate.score, 5);
      if (gain > bestGain || (gain === bestGain && best && candidate.score > best.score)) {
        bestGain = gain;
        best = candidate;
      }
    }
    if (!best) break;
    picks.push(best);
    const contributions = candidateTermContributions(best);
    for (const [termIndex, contribution] of contributions.entries()) {
      covered.set(termIndex, Math.max(covered.get(termIndex) ?? 0, contribution));
    }
  }

  if (picks.length < 2 || picks.length > 3) return null;
  if (!parts.every((part) => unionPartCoverage(picks, part) >= 0.5)) return null;

  for (const pick of picks) {
    const others = picks.filter((entry) => entry !== pick);
    const otherCovered = new Set();
    for (const other of others) {
      for (const termIndex of candidateTermContributions(other).keys()) otherCovered.add(termIndex);
    }
    const contributes = [...candidateTermContributions(pick).keys()].some(
      (termIndex) => !otherCovered.has(termIndex)
    );
    if (!contributes) return null;
    if (!parts.some((part) => partCoverage(pick, part, queryTerms) >= 0.5)) return null;
  }

  let unionWeight = 0;
  for (const contribution of covered.values()) unionWeight += contribution;
  const unionCoverage = Math.min(1, unionWeight / totalQueryIdf);
  if (unionCoverage < retrieval.combinedWeightedCoverage) return null;

  return { picks, coverage: unionCoverage };
}

function labelForCandidate(candidate) {
  if (candidate.type === 'qa') {
    return candidate.item.topic || candidate.item.question;
  }
  return candidate.item.theme || 'Informacao';
}

export function formatCombinedAnswer(picks, knownLinks = [], sanitizeOptions = {}) {
  const parts = [];
  const links = [];
  for (const pick of picks) {
    const label = labelForCandidate(pick);
    const rawText = pick.type === 'qa' ? pick.item.answer : pick.item.text;
    const cleaned = sanitizeText(rawText, {
      links: pick.item.links ?? [],
      knownLinks,
      ...sanitizeOptions
    });
    if (!cleaned.text) return { text: '', links: [] };
    for (const link of cleaned.links) {
      if (!links.some((existing) => existing.address === link.address && existing.name === link.name)) {
        links.push(link);
      }
    }
    parts.push(`${label}: ${cleaned.text}`);
  }
  return sanitizeText(parts.join('\n\n'), { links, knownLinks });
}

function sanitizeDirectItem(candidate, knownLinks, sanitizeOptions = {}) {
  const rawText = candidate.type === 'qa' ? candidate.item.answer : candidate.item.text;
  const cleaned = sanitizeText(rawText, {
    links: candidate.item.links ?? [],
    knownLinks,
    ...sanitizeOptions
  });
  const item =
    candidate.type === 'qa'
      ? {
          type: 'qa',
          id: candidate.item.id,
          question: candidate.item.question,
          topic: candidate.item.topic
        }
      : {
          type: 'chunk',
          id: candidate.item.id,
          title: candidate.item.title,
          theme: candidate.item.theme
        };
  return { text: cleaned.text, links: cleaned.links, item };
}

function evaluateQAEligibility(candidate, candidates, retrieval, multiPart) {
  if (!candidate) return { eligible: false, reason: 'no-qa-candidate' };
  if (candidate.weakFuzzyStem || candidate.weakFuzzy) return { eligible: false, reason: 'weak-fuzzy' };
  if (candidate.weightedCoverage < retrieval.directWeightedCoverage) {
    return { eligible: false, reason: 'weighted-coverage' };
  }
  if (!hasDiscriminativeMatch(candidate) && !candidate.phraseMatch) {
    return { eligible: false, reason: 'generic-only-evidence' };
  }
  if (multiPart && candidate.weightedCoverage < 0.85) {
    return { eligible: false, reason: 'partial-multipart' };
  }
  if (!candidate.strongFieldMatched && !candidate.phraseMatch) {
    return { eligible: false, reason: 'no-strong-field' };
  }
  if (
    !candidate.phraseMatch &&
    (candidate.strongFieldWeightedCoverage ?? 0) < retrieval.directWeightedCoverage
  ) {
    return { eligible: false, reason: 'strong-field-coverage' };
  }
  if (candidate.score < retrieval.minEvidenceFloor) {
    return { eligible: false, reason: 'score-floor' };
  }
  const competitor = findCompetitor(candidate, candidates);
  const margin = computeMargin(candidate, competitor, retrieval);
  if (!margin.pass) return { eligible: false, reason: 'margin', margin };
  return { eligible: true, margin };
}

function evaluateChunkEligibility(candidate, candidates, retrieval, multiPart) {
  if (!candidate) return { eligible: false, reason: 'no-chunk-candidate' };
  if (candidate.weakFuzzyStem || candidate.weakFuzzy) return { eligible: false, reason: 'weak-fuzzy' };
  if (candidate.weightedCoverage < retrieval.chunkWeightedCoverage) {
    return { eligible: false, reason: 'weighted-coverage' };
  }
  if (!hasDiscriminativeMatch(candidate) && !candidate.phraseMatch) {
    return { eligible: false, reason: 'generic-only-evidence' };
  }
  if (multiPart && candidate.weightedCoverage < 0.85) {
    return { eligible: false, reason: 'partial-multipart' };
  }
  const strongEvidence =
    candidate.strongFieldMatched ||
    candidate.phraseMatch ||
    candidate.bodyWeightedCoverage >= 0.9;
  if (!strongEvidence) return { eligible: false, reason: 'no-strong-field' };
  if (candidate.score < retrieval.minEvidenceFloor) {
    return { eligible: false, reason: 'score-floor' };
  }
  const competitor = findCompetitor(candidate, candidates);
  const margin = computeMargin(candidate, competitor, retrieval);
  if (!margin.pass) return { eligible: false, reason: 'margin', margin };
  return { eligible: true, margin };
}

export function answerDirect({
  queryPhrase,
  question,
  queryTerms = [],
  candidates,
  knownLinks = [],
  sanitizeOptions = {},
  base,
  retrieval,
  exactQa
}) {
  const exact = exactQa ?? findExactQA(queryPhrase, base);
  if (exact) {
    const cleaned = sanitizeText(exact.answer, {
      links: exact.links ?? [],
      knownLinks,
      ...sanitizeOptions
    });
    if (!cleaned.text) return null;
    return {
      match: 'qa',
      text: cleaned.text,
      links: cleaned.links,
      items: [{ type: 'qa', id: exact.id, question: exact.question, topic: exact.topic }],
      decision: {
        route: 'direct',
        reason: 'exact-question-or-alias',
        topCandidateId: exact.id,
        weightedCoverage: 1,
        margin: null
      }
    };
  }

  const multiPart = isMultiPartQuery(queryPhrase, question);
  const qaCandidate = candidates.find((candidate) => candidate.type === 'qa');
  const qaEvaluation = evaluateQAEligibility(qaCandidate, candidates, retrieval, multiPart);
  if (qaEvaluation.eligible) {
    const cleaned = sanitizeDirectItem(qaCandidate, knownLinks, sanitizeOptions);
    if (cleaned.text) {
      return {
        match: 'qa',
        text: cleaned.text,
        links: cleaned.links,
        items: [cleaned.item],
        decision: {
          route: 'direct',
          reason: 'qa-evidence',
          topCandidateId: qaCandidate.item.id,
          weightedCoverage: qaCandidate.weightedCoverage,
          margin: qaEvaluation.margin
        }
      };
    }
  }

  const chunkCandidate = candidates.find((candidate) => candidate.type === 'chunk');
  const chunkEvaluation = evaluateChunkEligibility(chunkCandidate, candidates, retrieval, multiPart);
  if (chunkEvaluation.eligible) {
    const cleaned = sanitizeDirectItem(chunkCandidate, knownLinks, sanitizeOptions);
    if (cleaned.text) {
      return {
        match: 'chunk',
        text: cleaned.text,
        links: cleaned.links,
        items: [cleaned.item],
        decision: {
          route: 'direct',
          reason: 'chunk-evidence',
          topCandidateId: chunkCandidate.item.id,
          weightedCoverage: chunkCandidate.weightedCoverage,
          margin: chunkEvaluation.margin
        }
      };
    }
  }

  const combined = selectCombinedCandidates(
    candidates,
    queryPhrase,
    retrieval,
    question,
    queryTerms
  );
  if (combined) {
    const cleaned = formatCombinedAnswer(combined.picks, knownLinks, sanitizeOptions);
    if (cleaned.text) {
      return {
        match: 'combined',
        text: cleaned.text,
        links: cleaned.links,
        items: combined.picks.map((pick) => ({
          type: pick.type,
          id: pick.item.id,
          label: labelForCandidate(pick)
        })),
        decision: {
          route: 'combined',
          reason: 'combined-weighted-coverage',
          topCandidateId: combined.picks[0].item.id,
          weightedCoverage: combined.coverage,
          margin: null
        }
      };
    }
  }

  return null;
}

export { isMultiPartQuery };
