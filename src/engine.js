import { prepareBase } from './base.js';
import { buildLexicon } from './lexicon.js';
import { normalizeText, tokenize } from './normalizer.js';
import { searchBase } from './search.js';
import { answerDirect, findExactQA, findCompetitor, computeMargin } from './direct.js';
import { buildNoAnswer } from './no-answer.js';
import { extractKnownLinksFromBase, sanitizeText } from './sanitize.js';
import { detectTermInconsistencies } from './terms.js';
import { assembleModelRequest, detectLevel, parseModelResponse } from './model/prompt.js';
import { createModelClient } from './model/adapters.js';
import { classifyProviderError, ERROR_TYPES, RagMotorError, redactSecret } from './errors.js';
import { analyzeQuery } from './retrieval/analyzer.js';
import { buildProtectedTermSet } from './retrieval/stemmer.js';
import { validateRetrievalConfig } from './retrieval/config.js';

function toErrorPayload(error, apiKey) {
  if (error instanceof RagMotorError) return error.toJSON();
  const classified = classifyProviderError({
    message: redactSecret(error?.message ?? String(error ?? 'Erro desconhecido'), apiKey),
    cause: error
  });
  return classified.toJSON();
}

function ensureWarnings(result, warnings) {
  if (warnings && warnings.length > 0) {
    return { ...result, warnings };
  }
  return result;
}

function computeBaseTokenSet(base) {
  const tokens = new Set();
  const addText = (text) => {
    for (const token of tokenize(text ?? '')) tokens.add(token);
  };
  for (const item of base.qa ?? []) {
    addText(item.question);
    addText(item.answer);
    for (const alias of item.aliases ?? []) addText(alias);
    for (const keyword of item.keywords ?? []) addText(keyword);
    addText(item.topic);
  }
  for (const chunk of base.chunks ?? []) {
    addText(chunk.title);
    addText(chunk.theme);
    addText(chunk.text);
    for (const alias of chunk.aliases ?? []) addText(alias);
    for (const keyword of chunk.keywords ?? []) addText(keyword);
  }
  return tokens;
}

function buildSnapshot(rawBase, { lexicon, protectedTerms }) {
  const prepared = prepareBase(rawBase ?? {}, { lexicon, protectedTerms });
  return {
    base: prepared,
    knownLinks: extractKnownLinksFromBase(prepared),
    baseTokenSet: computeBaseTokenSet(prepared)
  };
}

function selectModelEvidence(candidates, base, retrieval) {
  const selected = [];
  const seenIds = new Set();
  const seenTexts = new Set();
  let totalChars = 0;

  const tryAdd = (type, item, rawText) => {
    if (selected.length >= retrieval.maxCandidates) return false;
    const idKey = `${type}:${item.id}`;
    if (seenIds.has(idKey)) return false;
    const textKey = normalizeText(rawText);
    if (textKey && seenTexts.has(textKey)) return false;
    const remaining = retrieval.maxEvidenceChars - totalChars;
    if (remaining <= 0) return false;
    const text = rawText.length > remaining ? rawText.slice(0, remaining) : rawText;
    if (!text.trim()) return false;
    seenIds.add(idKey);
    if (textKey) seenTexts.add(textKey);
    totalChars += text.length;
    selected.push({
      type,
      id: item.id,
      title: type === 'qa' ? item.topic || item.question : item.title || item.theme,
      text
    });
    return true;
  };

  for (const candidate of candidates) {
    if (candidate.weightedCoverage < retrieval.evidenceMinCoverage) continue;
    const rawText = candidate.type === 'qa' ? candidate.item.answer : candidate.item.text;
    if (!tryAdd(candidate.type, candidate.item, rawText)) {
      if (selected.length >= retrieval.maxCandidates) break;
      if (retrieval.maxEvidenceChars - totalChars <= 0) break;
    }
  }

  if (selected.length === 0) {
    // Preserve the third recognition layer with a bounded fallback, never the whole base.
    const fallbackLimit = Math.min(4, retrieval.maxCandidates);
    for (const item of base.qa ?? []) {
      if (selected.length >= fallbackLimit) break;
      tryAdd('qa', item, item.answer);
    }
    for (const item of base.chunks ?? []) {
      if (selected.length >= fallbackLimit) break;
      tryAdd('chunk', item, item.text);
    }
  }

  return selected;
}

function roundDiagnostic(value, digits = 4) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value ?? null;
  return Number(value.toFixed(digits));
}

function buildDiagnostics({ route, candidates, decision, retrieval }) {
  const top = candidates?.[0] ?? null;
  const competitor = top ? findCompetitor(top, candidates ?? []) : null;
  const margin = decision?.margin ?? (top ? computeMargin(top, competitor, retrieval) : null);
  const topCandidates = (candidates ?? []).slice(0, 5).map((candidate) => ({
    id: candidate.item.id,
    type: candidate.type,
    score: roundDiagnostic(candidate.score),
    bm25Score: roundDiagnostic(candidate.bm25Score),
    weightedCoverage: roundDiagnostic(candidate.weightedCoverage),
    matchedTerms: (candidate.matchedTerms ?? []).map((matched) => ({
      term: matched.term,
      kind: matched.kind,
      weight: roundDiagnostic(matched.weight)
    }))
  }));
  const matchedTermKinds = [
    ...new Set(
      (top?.matchedTerms ?? []).map((matched) => matched.kind)
    )
  ];
  return {
    route,
    topCandidateIds: topCandidates.map((candidate) => candidate.id),
    topCandidates,
    weightedCoverage: roundDiagnostic(decision?.weightedCoverage ?? top?.weightedCoverage ?? 0),
    margin: margin
      ? {
          delta: roundDiagnostic(margin.delta),
          ratio: roundDiagnostic(margin.ratio),
          pass: margin.pass,
          competitorId: margin.competitorId
        }
      : null,
    matchedTermKinds
  };
}

export function createRagMotor(config = {}) {
  if (!config || typeof config !== 'object') {
    throw new TypeError('Configuracao do ragmotor invalida.');
  }

  const retrieval = validateRetrievalConfig(config.retrieval);
  const lexicon = buildLexicon({
    terms: config.terms,
    synonyms: config.synonyms,
    extraWords: config.extraWords ?? []
  });
  const protectedTerms = buildProtectedTermSet(config.terms, config.synonyms);

  let snapshot = buildSnapshot(config.base ?? {}, { lexicon, protectedTerms });
  const terms = config.terms;
  const synonyms = config.synonyms;
  const termContext = config.termContext ?? config.terms?.context ?? '';
  const writingRules = config.writingRules ?? config.terms?.writingRules ?? [];
  const contact = config.contact;

  let modelClient = null;
  let modelInitError = null;
  let modelApiKey = '';
  if (config.model && typeof config.model === 'object') {
    modelApiKey = config.model.apiKey ?? config.model.key ?? config.model.chave ?? '';
    try {
      modelClient = createModelClient(config.model, { fetchImpl: config.fetch });
    } catch (error) {
      modelInitError = error;
    }
  }

  function getStats() {
    const base = snapshot.base;
    return {
      qaCount: base.qa.length,
      chunkCount: base.chunks.length,
      topicCount: base.topics.length,
      modelConfigured: Boolean(modelClient),
      indexedRecordCount: base.index?.recordCount ?? 0,
      vocabularySize: base.index?.vocabulary?.length ?? 0,
      aliasCount: base.index?.aliasCount ?? 0,
      keywordCount: base.index?.keywordCount ?? 0
    };
  }

  function updateBase(newBase) {
    const nextSnapshot = buildSnapshot(newBase, { lexicon, protectedTerms });
    snapshot = nextSnapshot;
    return getStats();
  }

  async function ask(question, options = {}) {
    if (typeof question !== 'string') {
      throw new TypeError('A pergunta deve ser uma string.');
    }

    const base = snapshot.base;
    const knownLinks = snapshot.knownLinks;
    const baseTokenSet = snapshot.baseTokenSet;
    const warnings = detectTermInconsistencies({
      terms,
      synonyms,
      termContext,
      base,
      context: options.context
    });

    const analyzed = analyzeQuery(question, lexicon, {
      knownTokens: baseTokenSet,
      protectedTerms
    });
    const resolved = analyzed.resolved;
    const queryPhrase = analyzed.normalized;
    let queryTokens = analyzed.tokens.filter(Boolean);
    if (queryTokens.length === 0) {
      queryTokens = tokenize(question);
    }

    const exactQa = question.trim() ? findExactQA(queryPhrase, base) : null;
    if (exactQa) {
      const cleaned = sanitizeText(exactQa.answer, {
        links: exactQa.links ?? [],
        knownLinks
      });
      const result = {
        ok: true,
        semResposta: false,
        text: cleaned.text,
        links: cleaned.links,
        source: 'direct',
        match: 'qa',
        items: [{ type: 'qa', id: exactQa.id, question: exactQa.question, topic: exactQa.topic }]
      };
      if (retrieval.debug) {
        result.diagnostics = {
          route: 'direct',
          topCandidateIds: [exactQa.id],
          topCandidates: [],
          weightedCoverage: 1,
          margin: null,
          matchedTermKinds: []
        };
      }
      return ensureWarnings(result, warnings);
    }

    if (question.trim() && resolved.ambiguities.length > 0) {
      const clarification = buildNoAnswer({
        query: question,
        queryNorm: queryPhrase,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates: [],
        contact,
        knownLinks
      });
      if (retrieval.debug) {
        clarification.diagnostics = {
          route: 'no-answer',
          topCandidateIds: [],
          topCandidates: [],
          weightedCoverage: 0,
          margin: null,
          matchedTermKinds: []
        };
      }
      return ensureWarnings(clarification, warnings);
    }

    if (!question.trim() || queryTokens.length === 0) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm: queryPhrase,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates: [],
        contact,
        knownLinks
      });
      if (retrieval.debug) {
        noAnswer.diagnostics = buildDiagnostics({ route: 'no-answer', candidates: [], retrieval });
      }
      return ensureWarnings(noAnswer, warnings);
    }

    const candidates = searchBase({
      query: question,
      queryTokens,
      queryNorm: queryPhrase,
      queryTerms: analyzed.terms,
      base,
      context: options.context,
      lexicon,
      protectedTerms
    });

    const direct = answerDirect({
      queryPhrase,
      question,
      candidates,
      knownLinks,
      base,
      retrieval,
      exactQa: null
    });
    if (direct) {
      const result = {
        ok: true,
        semResposta: false,
        text: direct.text,
        links: direct.links,
        source: 'direct',
        match: direct.match,
        items: direct.items
      };
      if (retrieval.debug) {
        result.diagnostics = buildDiagnostics({
          route: direct.match === 'combined' ? 'combined' : 'direct',
          candidates,
          decision: direct.decision,
          retrieval
        });
      }
      return ensureWarnings(result, warnings);
    }

    if (modelInitError) {
      const result = {
        ok: false,
        error: toErrorPayload(modelInitError, modelApiKey)
      };
      if (retrieval.debug) {
        result.diagnostics = buildDiagnostics({ route: 'error', candidates, retrieval });
      }
      return ensureWarnings(result, warnings);
    }

    if (!modelClient) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm: queryPhrase,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks
      });
      if (retrieval.debug) {
        noAnswer.diagnostics = buildDiagnostics({ route: 'no-answer', candidates, retrieval });
      }
      return ensureWarnings(noAnswer, warnings);
    }

    const topCandidate = candidates[0];
    const topicHint = topCandidate
      ? topCandidate.type === 'qa'
        ? topCandidate.item.topic
        : `${topCandidate.item.theme} ${topCandidate.item.title}`
      : '';
    const level = detectLevel(question, options.context, topicHint);
    const evidence = selectModelEvidence(candidates, base, retrieval);
    const request = assembleModelRequest({
      question,
      level,
      context: options.context,
      candidates,
      evidence,
      base,
      terms,
      termContext,
      writingRules,
      config
    });

    let response;
    try {
      response = await modelClient.complete({
        system: request.system,
        messages: request.messages
      });
    } catch (error) {
      const result = {
        ok: false,
        error: toErrorPayload(error, modelApiKey)
      };
      if (retrieval.debug) {
        result.diagnostics = buildDiagnostics({ route: 'error', candidates, retrieval });
      }
      return ensureWarnings(result, warnings);
    }

    const parsed = parseModelResponse(response?.text);
    if (parsed.noAnswer) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm: queryPhrase,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks
      });
      const result = { ...noAnswer, level };
      if (retrieval.debug) {
        result.diagnostics = buildDiagnostics({ route: 'no-answer', candidates, retrieval });
      }
      return ensureWarnings(result, warnings);
    }

    const cleaned = sanitizeText(parsed.text, { knownLinks });
    if (!cleaned.text) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm: queryPhrase,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks
      });
      const result = { ...noAnswer, level };
      if (retrieval.debug) {
        result.diagnostics = buildDiagnostics({ route: 'no-answer', candidates, retrieval });
      }
      return ensureWarnings(result, warnings);
    }

    const result = {
      ok: true,
      semResposta: false,
      text: cleaned.text,
      links: cleaned.links,
      source: 'model',
      level
    };
    if (retrieval.debug) {
      result.diagnostics = buildDiagnostics({ route: 'model', candidates, retrieval });
    }
    return ensureWarnings(result, warnings);
  }

  return {
    ask,
    updateBase,
    getTopics: () => [...(snapshot.base.topics ?? [])],
    getStats
  };
}

export { ERROR_TYPES };
