import { normalizeText, tokenize } from './normalizer.js';
import { containsAbsolutePromise, sanitizeText } from './sanitize.js';
import {
  hasDiscriminativeMatch,
  hasDirectAuthorizingMatch,
  hasAnyDirectAuthorizedMatch
} from './retrieval/evidence.js';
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
    const directAliases = Array.isArray(item.directAliasNorms)
      ? item.directAliasNorms
      : item.aliasNorms;
    if (Array.isArray(directAliases) && directAliases.includes(normalizedQuery)) return item;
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

export function splitQuestionPartsDetailed(rawQuestion, queryTerms = []) {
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
    const normalizedPart = normalizeText(rawPart);
    queryTerms.forEach((term, index) => {
      if (!term.expression) return;
      const phrase = normalizeText(term.original ?? term.surface ?? '');
      if (phrase && normalizedPart.includes(phrase)) indices.add(index);
    });
    if (indices.size > 0) {
      parts.push({
        text: rawPart,
        termIndices: [...indices],
        terms: [...indices].map((index) => queryTerms[index]?.original ?? queryTerms[index]?.surface ?? '')
      });
    }
  }
  return parts.length >= 2 ? parts : [];
}

export function splitQuestionParts(rawQuestion, queryTerms = []) {
  return splitQuestionPartsDetailed(rawQuestion, queryTerms).map((part) => part.termIndices);
}

function questionPartCoverageForMatched(rawQuestion, queryTerms, matched) {
  const parts = splitQuestionPartsDetailed(rawQuestion, queryTerms);
  if (parts.length === 0) return [];
  return parts.map((part) => {
    const hit = part.termIndices.filter((index) => matched.has(index)).length;
    return {
      part: part.text,
      terms: part.terms,
      matchedTerms: part.termIndices
        .filter((index) => matched.has(index))
        .map((index) => queryTerms[index]?.original ?? queryTerms[index]?.surface ?? ''),
      termCount: part.termIndices.length,
      coverage: part.termIndices.length === 0 ? 0 : hit / part.termIndices.length
    };
  });
}

export function getQuestionPartCoverage(rawQuestion, queryTerms = [], candidate) {
  const matched = new Set((candidate?.matchedTerms ?? []).map((entry) => entry.termIndex));
  return questionPartCoverageForMatched(rawQuestion, queryTerms, matched);
}

export function getQuestionPartCoverageForCandidates(rawQuestion, queryTerms = [], candidates = []) {
  const matched = new Set();
  for (const candidate of candidates ?? []) {
    for (const entry of candidate?.matchedTerms ?? []) matched.add(entry.termIndex);
  }
  return questionPartCoverageForMatched(rawQuestion, queryTerms, matched);
}

function partCoverage(candidate, partTermIndices, queryTerms) {
  if (!partTermIndices || partTermIndices.length === 0) return 0;
  const matched = new Set((candidate.matchedTerms ?? []).map((entry) => entry.termIndex));
  const hit = partTermIndices.filter((index) => matched.has(index)).length;
  return hit / partTermIndices.length;
}

function selectCombinedCandidates(candidates, queryPhrase, retrieval, rawQuestion, queryTerms = []) {
  if (!isMultiPartQuery(queryPhrase, rawQuestion)) {
    return { picks: null, coverage: null, failure: null };
  }
  const parts = splitQuestionParts(rawQuestion ?? queryPhrase, queryTerms);
  if (parts.length < 2) {
    return {
      picks: null,
      coverage: null,
      failure: {
        reasonCode: 'MULTIPART_INCOMPLETE',
        details: { stage: 'split-parts', rawParts: 0 }
      }
    };
  }
  const seenAnswerKeys = new Set();
  const directCandidate = (candidate) =>
    hasDirectAuthorizingMatch(candidate) ||
    (candidate.phraseMatch && hasAnyDirectAuthorizedMatch(candidate));
  const usable = candidates
    .filter(
      (candidate) =>
        !candidate.weakFuzzy &&
        !candidate.weakFuzzyStem &&
        candidate.weightedCoverage >= 0.3 &&
        candidate.score >= retrieval.minEvidenceFloor &&
        directCandidate(candidate) &&
        parts.some((part) => partCoverage(candidate, part, queryTerms) >= 0.5)
    )
    .filter((candidate) => {
      const key = normalizedAnswerKey(candidate);
      if (!key) return true;
      if (seenAnswerKeys.has(key)) return false;
      seenAnswerKeys.add(key);
      return true;
    });
  if (usable.length < 2) {
    return {
      picks: null,
      coverage: null,
      failure: {
        reasonCode: 'MULTIPART_INCOMPLETE',
        details: { stage: 'usable-candidates', usable: usable.length, parts: parts.length }
      }
    };
  }

  const totalQueryIdf = usable[0].totalQueryIdf ?? 0;
  if (totalQueryIdf <= 0) {
    return {
      picks: null,
      coverage: null,
      failure: {
        reasonCode: 'INSUFFICIENT_EVIDENCE',
        details: { stage: 'total-query-idf', totalQueryIdf }
      }
    };
  }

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

  if (picks.length < 2 || picks.length > 3) {
    return {
      picks: null,
      coverage: null,
      failure: {
        reasonCode: 'MULTIPART_INCOMPLETE',
        details: { stage: 'pick-count', picks: picks.length, parts: parts.length }
      }
    };
  }
  if (!parts.every((part) => unionPartCoverage(picks, part) >= 0.5)) {
    return {
      picks: null,
      coverage: null,
      failure: {
        reasonCode: 'MULTIPART_INCOMPLETE',
        details: { stage: 'part-coverage', picks: picks.length, parts: parts.length }
      }
    };
  }

  for (const pick of picks) {
    const others = picks.filter((entry) => entry !== pick);
    const otherCovered = new Set();
    for (const other of others) {
      for (const termIndex of candidateTermContributions(other).keys()) otherCovered.add(termIndex);
    }
    const contributes = [...candidateTermContributions(pick).keys()].some(
      (termIndex) => !otherCovered.has(termIndex)
    );
    if (!contributes) {
      return {
        picks: null,
        coverage: null,
        failure: {
          reasonCode: 'MULTIPART_INCOMPLETE',
          details: { stage: 'unique-contribution', picks: picks.length, parts: parts.length }
        }
      };
    }
    if (!parts.some((part) => partCoverage(pick, part, queryTerms) >= 0.5)) {
      return {
        picks: null,
        coverage: null,
        failure: {
          reasonCode: 'MULTIPART_INCOMPLETE',
          details: { stage: 'pick-part-coverage', picks: picks.length, parts: parts.length }
        }
      };
    }
  }

  let unionWeight = 0;
  for (const contribution of covered.values()) unionWeight += contribution;
  const unionCoverage = Math.min(1, unionWeight / totalQueryIdf);
  if (unionCoverage < retrieval.combinedWeightedCoverage) {
    return {
      picks: null,
      coverage: unionCoverage,
      failure: {
        reasonCode: 'MULTIPART_INCOMPLETE',
        details: {
          stage: 'combined-weighted-coverage',
          unionCoverage,
          threshold: retrieval.combinedWeightedCoverage
        }
      }
    };
  }

  return { picks, coverage: unionCoverage, failure: null };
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

function rejection(code, details) {
  return { eligible: false, reasonCode: code, details };
}

function evaluationSnapshot(candidate, retrieval, extra = {}) {
  return {
    score: candidate.score,
    weightedCoverage: candidate.weightedCoverage,
    strongFieldWeightedCoverage: candidate.strongFieldWeightedCoverage ?? 0,
    bodyWeightedCoverage: candidate.bodyWeightedCoverage ?? 0,
    threshold: extra.threshold,
    ...extra
  };
}

function evaluateQAEligibility(candidate, candidates, retrieval, multiPart) {
  if (!candidate) return { eligible: false, reasonCode: 'NO_CANDIDATES', reason: 'no-qa-candidate' };
  if (candidate.weakFuzzyStem || candidate.weakFuzzy) {
    return rejection('WEAK_FUZZY_MATCH', evaluationSnapshot(candidate, retrieval));
  }
  if (candidate.weightedCoverage < retrieval.directWeightedCoverage) {
    return rejection(
      'LOW_QUERY_COVERAGE',
      evaluationSnapshot(candidate, retrieval, { threshold: retrieval.directWeightedCoverage })
    );
  }
  const directEvidence =
    hasDirectAuthorizingMatch(candidate) ||
    (candidate.phraseMatch && hasAnyDirectAuthorizedMatch(candidate));
  if (!directEvidence) {
    if (hasDiscriminativeMatch(candidate)) {
      return rejection('RELATION_NOT_DIRECT', evaluationSnapshot(candidate, retrieval));
    }
    return rejection('NO_DISCRIMINATIVE_TERM', evaluationSnapshot(candidate, retrieval));
  }
  if (multiPart && candidate.weightedCoverage < 0.85) {
    return rejection('MULTIPART_INCOMPLETE', evaluationSnapshot(candidate, retrieval, { threshold: 0.85 }));
  }
  if (!candidate.strongFieldMatched && !candidate.phraseMatch) {
    return rejection(
      candidate.answerScore > 0 ? 'ANSWER_ONLY_MATCH' : 'NO_DISCRIMINATIVE_TERM',
      evaluationSnapshot(candidate, retrieval)
    );
  }
  if (
    !candidate.phraseMatch &&
    (candidate.strongFieldWeightedCoverage ?? 0) < retrieval.directWeightedCoverage
  ) {
    return rejection(
      'LOW_QUERY_COVERAGE',
      evaluationSnapshot(candidate, retrieval, { threshold: retrieval.directWeightedCoverage })
    );
  }
  if (candidate.score < retrieval.minEvidenceFloor) {
    return rejection(
      'INSUFFICIENT_EVIDENCE',
      evaluationSnapshot(candidate, retrieval, { threshold: retrieval.minEvidenceFloor })
    );
  }
  const competitor = findCompetitor(candidate, candidates);
  const margin = computeMargin(candidate, competitor, retrieval);
  if (!margin.pass) {
    return rejection('MARGIN_NOT_MET', evaluationSnapshot(candidate, retrieval, { margin }));
  }
  return { eligible: true, margin, reasonCode: null };
}

function evaluateChunkEligibility(candidate, candidates, retrieval, multiPart) {
  if (!candidate) return { eligible: false, reasonCode: 'NO_CANDIDATES', reason: 'no-chunk-candidate' };
  if (candidate.weakFuzzyStem || candidate.weakFuzzy) {
    return rejection('WEAK_FUZZY_MATCH', evaluationSnapshot(candidate, retrieval));
  }
  if (candidate.weightedCoverage < retrieval.chunkWeightedCoverage) {
    return rejection(
      'LOW_QUERY_COVERAGE',
      evaluationSnapshot(candidate, retrieval, { threshold: retrieval.chunkWeightedCoverage })
    );
  }
  const directEvidence =
    hasDirectAuthorizingMatch(candidate) ||
    (candidate.phraseMatch && hasAnyDirectAuthorizedMatch(candidate));
  if (!directEvidence) {
    if (hasDiscriminativeMatch(candidate)) {
      return rejection('RELATION_NOT_DIRECT', evaluationSnapshot(candidate, retrieval));
    }
    return rejection('NO_DISCRIMINATIVE_TERM', evaluationSnapshot(candidate, retrieval));
  }
  if (multiPart && candidate.weightedCoverage < 0.85) {
    return rejection('MULTIPART_INCOMPLETE', evaluationSnapshot(candidate, retrieval, { threshold: 0.85 }));
  }
  const strongEvidence =
    candidate.strongFieldMatched ||
    candidate.phraseMatch ||
    candidate.bodyWeightedCoverage >= 0.9;
  if (!strongEvidence) {
    if ((candidate.bodyWeightedCoverage ?? 0) > 0 || candidate.bodyScore > 0) {
      return rejection('BODY_ONLY_MATCH', evaluationSnapshot(candidate, retrieval));
    }
    return rejection('NO_DISCRIMINATIVE_TERM', evaluationSnapshot(candidate, retrieval));
  }
  if (candidate.score < retrieval.minEvidenceFloor) {
    return rejection(
      'INSUFFICIENT_EVIDENCE',
      evaluationSnapshot(candidate, retrieval, { threshold: retrieval.minEvidenceFloor })
    );
  }
  const competitor = findCompetitor(candidate, candidates);
  const margin = computeMargin(candidate, competitor, retrieval);
  if (!margin.pass) {
    return rejection('MARGIN_NOT_MET', evaluationSnapshot(candidate, retrieval, { margin }));
  }
  return { eligible: true, margin, reasonCode: null };
}

function rejectionDiagnostic(candidate, evaluation) {
  if (!candidate || !evaluation || evaluation.eligible) return null;
  return {
    id: candidate.item?.id ?? null,
    type: candidate.type,
    reasonCode: evaluation.reasonCode,
    score: candidate.score,
    weightedCoverage: candidate.weightedCoverage,
    strongFieldWeightedCoverage: candidate.strongFieldWeightedCoverage ?? 0,
    bodyWeightedCoverage: candidate.bodyWeightedCoverage ?? 0,
    margin: evaluation.details?.margin ?? null,
    details: evaluation.details ?? {}
  };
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
  exactQa,
  diagnostics
}) {
  const sink = diagnostics && typeof diagnostics === 'object' ? diagnostics : null;
  if (sink) {
    if (!Array.isArray(sink.rejectedCandidates)) sink.rejectedCandidates = [];
    if (sink.combined === undefined) sink.combined = null;
    if (sink.composition === undefined) sink.composition = null;
    if (sink.localEvidence === undefined) sink.localEvidence = null;
  }
  const exact = exactQa ?? findExactQA(queryPhrase, base);
  if (exact) {
    const cleaned = sanitizeText(exact.answer, {
      links: exact.links ?? [],
      knownLinks,
      ...sanitizeOptions
    });
    if (!cleaned.text) return null;
    if (sink) {
      sink.localEvidence = {
        match: 'qa',
        reason: 'exact-question-or-alias',
        selectedItemIds: [exact.id],
        decision: { weightedCoverage: 1, margin: null }
      };
    }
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
  if (sink && qaCandidate && !qaEvaluation.eligible) {
    const rejected = rejectionDiagnostic(qaCandidate, qaEvaluation);
    if (rejected) sink.rejectedCandidates.push(rejected);
  }
  if (qaEvaluation.eligible) {
    const cleaned = sanitizeDirectItem(qaCandidate, knownLinks, sanitizeOptions);
    if (cleaned.text) {
      if (sink) {
        sink.localEvidence = {
          match: 'qa',
          reason: 'qa-evidence',
          selectedItemIds: [qaCandidate.item.id],
          decision: {
            weightedCoverage: qaCandidate.weightedCoverage,
            margin: qaEvaluation.margin
          }
        };
      }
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
  if (sink && chunkCandidate && !chunkEvaluation.eligible) {
    const rejected = rejectionDiagnostic(chunkCandidate, chunkEvaluation);
    if (rejected) sink.rejectedCandidates.push(rejected);
  }
  if (chunkEvaluation.eligible) {
    const cleaned = sanitizeDirectItem(chunkCandidate, knownLinks, sanitizeOptions);
    if (cleaned.text) {
      if (sink) {
        sink.localEvidence = {
          match: 'chunk',
          reason: 'chunk-evidence',
          selectedItemIds: [chunkCandidate.item.id],
          decision: {
            weightedCoverage: chunkCandidate.weightedCoverage,
            margin: chunkEvaluation.margin
          }
        };
      }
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
  if (sink) {
    if (combined.failure) sink.combined = combined.failure;
    if (combined.picks) {
      sink.combined = {
        attempted: true,
        succeeded: false,
        pickIds: combined.picks.map((pick) => pick.item.id),
        coverage: combined.coverage
      };
    }
  }
  if (combined.picks) {
    const coherent = validateCombinedCoherence(combined.picks);
    if (coherent) {
      const cleaned = formatCombinedAnswer(combined.picks, knownLinks, sanitizeOptions);
      if (cleaned.text) {
        if (sink) {
          sink.composition = {
            attempted: true,
            succeeded: true,
            reasonCode: null,
            pickIds: combined.picks.map((pick) => pick.item.id),
            coverage: combined.coverage
          };
          sink.combined = {
            attempted: true,
            succeeded: true,
            pickIds: combined.picks.map((pick) => pick.item.id),
            coverage: combined.coverage
          };
          sink.localEvidence = {
            match: 'combined',
            reason: 'combined-weighted-coverage',
            selectedItemIds: combined.picks.map((pick) => pick.item.id),
            decision: { weightedCoverage: combined.coverage, margin: null }
          };
        }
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
      if (sink) {
        sink.composition = {
          attempted: true,
          succeeded: false,
          reasonCode: 'COMPOSITION_FAILED',
          stage: 'cleaned-empty',
          pickIds: combined.picks.map((pick) => pick.item.id),
          coverage: combined.coverage
        };
        sink.rejectedCandidates.push({
          id: combined.picks.map((pick) => pick.item.id).join('+'),
          type: 'combined',
          reasonCode: 'COMPOSITION_FAILED',
          score: null,
          weightedCoverage: combined.coverage,
          details: { stage: 'cleaned-empty' }
        });
      }
    } else if (sink) {
      sink.composition = {
        attempted: true,
        succeeded: false,
        reasonCode: 'COMPOSITION_FAILED',
        stage: 'coherence',
        pickIds: combined.picks.map((pick) => pick.item.id),
        coverage: combined.coverage
      };
      sink.rejectedCandidates.push({
        id: combined.picks.map((pick) => pick.item.id).join('+'),
        type: 'combined',
        reasonCode: 'COMPOSITION_FAILED',
        score: null,
        weightedCoverage: combined.coverage,
        details: { stage: 'coherence' }
      });
    }
    const fallback = fallbackSingleBest(combined.picks, knownLinks, sanitizeOptions);
    if (fallback) {
      if (sink) {
        sink.localEvidence = {
          match: fallback.match,
          reason: fallback.decision.reason,
          selectedItemIds: fallback.items?.map((item) => item.id) ?? [],
          decision: fallback.decision
        };
      }
      return fallback;
    }
  }

  return null;
}

export { isMultiPartQuery };
