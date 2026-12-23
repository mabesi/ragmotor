import { normalizeText, tokenize } from './normalizer.js';
import { containsAbsolutePromise, sanitizeText } from './sanitize.js';
import { hasDiscriminativeMatch } from './retrieval/evidence.js';
import { stemPortuguese } from './retrieval/stemmer.js';
import { splitSentences, countWords, splitSentencesIntoParts } from './message.js';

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
  const seenAnswerKeys = new Set();
  const usable = candidates
    .filter(
      (candidate) =>
        !candidate.weakFuzzy &&
        !candidate.weakFuzzyStem &&
        candidate.weightedCoverage >= 0.3 &&
        candidate.score >= retrieval.minEvidenceFloor &&
        (hasDiscriminativeMatch(candidate) || candidate.phraseMatch) &&
        parts.some((part) => partCoverage(candidate, part, queryTerms) >= 0.5)
    )
    .filter((candidate) => {
      const key = normalizedAnswerKey(candidate);
      if (!key) return true;
      if (seenAnswerKeys.has(key)) return false;
      seenAnswerKeys.add(key);
      return true;
    });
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


function normalizedSentenceSet(text) {
  return splitSentences(text).map((sentence) => normalizeText(sentence));
}

function numericTokens(text) {
  return (String(text ?? '').match(/\d+(?:[.,]\d+)?/g) ?? []).map((value) => value.replace(',', '.'));
}

function hasTimeUnit(text) {
  return /\b(ano|anos|mes|meses|dia|dias|hora|horas|semana|semanas)\b/.test(normalizeText(text));
}

function hasMaintainVerb(text) {
  return /\b(mantid[oa]s?|guardad[oa]s?|armazenad[oa]s?|retid[oa]s?|conservad[oa]s?|preservad[oa]s?|permanec\w*)\b/.test(
    normalizeText(text)
  );
}

function hasDeleteVerb(text) {
  return /\b(apagad[oa]s?|excluid[oa]s?|removid[oa]s?|deletad[oa]s?|eliminad[oa]s?|destruid[oa]s?|expir\w*)\b/.test(
    normalizeText(text)
  );
}

function isNegativeSentence(text) {
  return /\b(nao|nunca|jamais|sem|not|never)\b/.test(normalizeText(text));
}

function detectContradiction(textA, textB) {
  const sentencesA = splitSentences(textA);
  const sentencesB = splitSentences(textB);
  for (const sentenceA of sentencesA) {
    for (const sentenceB of sentencesB) {
      const tokensA = tokenize(sentenceA);
      const tokensB = tokenize(sentenceB);
      const shared = tokensA.filter((token) => tokensB.includes(token));
      if (shared.length === 0) continue;

      if (
        (hasMaintainVerb(sentenceA) && hasDeleteVerb(sentenceB)) ||
        (hasDeleteVerb(sentenceA) && hasMaintainVerb(sentenceB))
      ) {
        return true;
      }

      const numsA = numericTokens(sentenceA);
      const numsB = numericTokens(sentenceB);
      if (numsA.length > 0 && numsB.length > 0) {
        const sameNumbers = numsA.slice().sort().join(',') === numsB.slice().sort().join(',');
        if (!sameNumbers) {
          const sharedNonNumeric = shared.filter((token) => !/^\d/.test(token));
          const minLength = Math.min(tokensA.length, tokensB.length);
          const overlap = sharedNonNumeric.length / Math.max(minLength, 1);
          if (
            (shared.length >= 2 && overlap >= 0.5) ||
            (hasTimeUnit(sentenceA) && hasTimeUnit(sentenceB) && sharedNonNumeric.length >= 1)
          ) {
            return true;
          }
        }
      }

      const sharedNonNumeric = shared.filter((token) => !/^\d/.test(token));
      const minLength = Math.min(tokensA.length, tokensB.length);
      const overlap = sharedNonNumeric.length / Math.max(minLength, 1);
      if (sharedNonNumeric.length >= 2 && overlap >= 0.5 && isNegativeSentence(sentenceA) !== isNegativeSentence(sentenceB)) {
        return true;
      }
    }
  }
  return false;
}

function validateCombinedCoherence(picks) {
  if (!Array.isArray(picks) || picks.length < 2) return false;
  const seenAnswers = new Set();
  for (const pick of picks) {
    const key = normalizedAnswerKey(pick);
    if (key && seenAnswers.has(key)) return false;
    if (key) seenAnswers.add(key);
    const rawText = pick.type === 'qa' ? pick.item.answer : pick.item.text;
    if (!rawText || containsAbsolutePromise(rawText)) return false;
  }
  for (let i = 0; i < picks.length; i += 1) {
    for (let j = i + 1; j < picks.length; j += 1) {
      const textA = picks[i].type === 'qa' ? picks[i].item.answer : picks[i].item.text;
      const textB = picks[j].type === 'qa' ? picks[j].item.answer : picks[j].item.text;
      if (detectContradiction(textA, textB)) return false;
    }
  }
  return true;
}

export function formatCombinedAnswer(picks, knownLinks = [], sanitizeOptions = {}) {
  const parts = [];
  const links = [];
  const seenClosings = new Set();
  const seenSentences = new Set();
  for (const pick of picks) {
    const label = labelForCandidate(pick);
    const rawText = pick.type === 'qa' ? pick.item.answer : pick.item.text;
    const cleaned = sanitizeText(rawText, {
      links: pick.item.links ?? [],
      knownLinks,
      ...sanitizeOptions
    });
    if (!cleaned.text) return { text: '', links: [], parts: [] };
    const sentences = splitSentences(cleaned.text);
    const kept = [];
    for (let index = 0; index < sentences.length; index += 1) {
      const sentence = sentences[index];
      const normalized = normalizeText(sentence);
      const isClosing = index === sentences.length - 1;
      if (!normalized) continue;
      if (seenSentences.has(normalized)) continue;
      if (isClosing && seenClosings.has(normalized)) continue;
      seenSentences.add(normalized);
      kept.push(sentence);
    }
    if (kept.length === 0) return { text: '', links: [], parts: [] };
    const lastKept = normalizeText(kept[kept.length - 1]);
    if (lastKept) seenClosings.add(lastKept);
    for (const link of cleaned.links) {
      if (!links.some((existing) => existing.address === link.address && existing.name === link.name)) {
        links.push(link);
      }
    }

    // Split long composed parts around 20-25 words per message, always on
    // sentence boundaries; a genuinely long single sentence stays intact.
    const labelWords = countWords(`${label}:`);
    const target = Math.max(8, 22 - labelWords);
    const min = Math.max(4, 20 - labelWords);
    const max = Math.max(8, 25 - labelWords);
    const chunks = splitSentencesIntoParts(kept, { target, min, max });
    for (const chunk of chunks) {
      parts.push(`${label}: ${chunk}`);
    }
  }
  const sanitized = sanitizeText(parts.join('\n\n'), {
    links,
    knownLinks,
    ...sanitizeOptions
  });
  return {
    text: sanitized.text,
    links: sanitized.links,
    parts: sanitized.text
      ? sanitized.text
          .split(/\n\s*\n/)
          .map((part) => part.trim())
          .filter(Boolean)
      : []
  };
}

function fallbackSingleBest(picks, knownLinks, sanitizeOptions) {
  const ordered = [...picks].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  for (const candidate of ordered) {
    const cleaned = sanitizeDirectItem(candidate, knownLinks, sanitizeOptions);
    if (!cleaned.text) continue;
    return {
      match: candidate.type,
      text: cleaned.text,
      links: cleaned.links,
      items: [cleaned.item],
      decision: {
        route: 'direct',
        reason: 'combined-fallback-single',
        topCandidateId: candidate.item.id,
        weightedCoverage: candidate.weightedCoverage,
        margin: null
      }
    };
  }
  return null;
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
    if (validateCombinedCoherence(combined.picks)) {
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
    const fallback = fallbackSingleBest(combined.picks, knownLinks, sanitizeOptions);
    if (fallback) return fallback;
  }

  return null;
}

export { isMultiPartQuery };
