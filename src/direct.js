import { normalizeText } from './normalizer.js';
import { sanitizeText } from './sanitize.js';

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

function selectCombinedCandidates(candidates, queryPhrase, retrieval, rawQuestion) {
  if (!isMultiPartQuery(queryPhrase, rawQuestion)) return null;
  const usable = candidates.filter(
    (candidate) =>
      !candidate.weakFuzzy &&
      !candidate.weakFuzzyStem &&
      candidate.weightedCoverage >= 0.2 &&
      candidate.score >= retrieval.minEvidenceFloor
  );
  if (usable.length < 2) return null;

  const totalQueryIdf = usable[0].totalQueryIdf ?? 0;
  if (totalQueryIdf <= 0) return null;

  const picks = [];
  const covered = new Map();

  while (picks.length < 3) {
    let best = null;
    let bestGain = 0;
    for (const candidate of usable) {
      if (picks.includes(candidate)) continue;
      const contributions = candidateTermContributions(candidate);
      let newWeight = 0;
      let overlapWeight = 0;
      for (const [termIndex, contribution] of contributions.entries()) {
        const already = covered.get(termIndex) ?? 0;
        if (already > 0) overlapWeight += contribution;
        else newWeight += contribution;
      }
      if (newWeight <= 0) continue;
      const gain = newWeight - 0.35 * overlapWeight + 0.02 * Math.min(candidate.score, 5);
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

function sanitizeDirectItem(candidate, knownLinks) {
  const rawText = candidate.type === 'qa' ? candidate.item.answer : candidate.item.text;
  const cleaned = sanitizeText(rawText, {
    links: candidate.item.links ?? [],
    knownLinks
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
  candidates,
  knownLinks = [],
  base,
  retrieval,
  exactQa
}) {
  const exact = exactQa ?? findExactQA(queryPhrase, base);
  if (exact) {
    const cleaned = sanitizeText(exact.answer, {
      links: exact.links ?? [],
      knownLinks
    });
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
    const cleaned = sanitizeDirectItem(qaCandidate, knownLinks);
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

  const chunkCandidate = candidates.find((candidate) => candidate.type === 'chunk');
  const chunkEvaluation = evaluateChunkEligibility(chunkCandidate, candidates, retrieval, multiPart);
  if (chunkEvaluation.eligible) {
    const cleaned = sanitizeDirectItem(chunkCandidate, knownLinks);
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

  const combined = selectCombinedCandidates(candidates, queryPhrase, retrieval, question);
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

  return null;
}

export { isMultiPartQuery };
