import { prepareBase } from './base.js';
import { buildLexicon } from './lexicon.js';
import { normalizeText, tokenize } from './normalizer.js';
import { searchBase } from './search.js';
import { answerDirect, findExactQA, findCompetitor, computeMargin } from './direct.js';
import { buildNoAnswer } from './no-answer.js';
import {
  extractKnownLinksFromBase,
  sanitizeText,
  containsProviderOrQuotaMention,
  findBackstageLeaks,
  removeBackstageSentences
} from './sanitize.js';
import { buildUpdatedContextSummary, normalizeDeeperMaterial } from './context.js';
import { formatMessageParts } from './message.js';
import { detectTermInconsistencies } from './terms.js';
import {
  assembleModelRequest,
  detectLevel,
  parseModelResponse,
  repairTruncatedModelText
} from './model/prompt.js';
import { createModelClient } from './model/adapters.js';
import { classifyProviderError, ERROR_TYPES, RagMotorError, redactSecret } from './errors.js';
import { analyzeQuery } from './retrieval/analyzer.js';
import { buildProtectedTermSet } from './retrieval/stemmer.js';
import { validateRetrievalConfig } from './retrieval/config.js';
import { computeEvidence, hasDiscriminativeMatch } from './retrieval/evidence.js';

function toErrorPayload(error, apiKey) {
  if (error instanceof RagMotorError) return error.toJSON();
  const classified = classifyProviderError({
    message: redactSecret(error?.message ?? String(error ?? 'Erro desconhecido'), apiKey),
    cause: error
  });
  return classified.toJSON();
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

function buildSanitizeOptions(base) {
  const internalIds = [];
  for (const item of base.qa ?? []) internalIds.push(item.id);
  for (const chunk of base.chunks ?? []) internalIds.push(chunk.id);
  const internalTitles = [];
  for (const chunk of base.chunks ?? []) {
    if (chunk.title) internalTitles.push(chunk.title);
    if (chunk.sourceTitle) internalTitles.push(chunk.sourceTitle);
  }
  return {
    internalIds: [...new Set(internalIds.filter(Boolean))],
    internalTitles: [...new Set(internalTitles.filter((value) => value && value.trim().length >= 2))]
  };
}

function buildSnapshot(rawBase, { lexicon, protectedTerms }) {
  const prepared = prepareBase(rawBase ?? {}, { lexicon, protectedTerms });
  return {
    base: prepared,
    knownLinks: extractKnownLinksFromBase(prepared),
    baseTokenSet: computeBaseTokenSet(prepared),
    sanitizeOptions: buildSanitizeOptions(prepared)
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
      title:
        type === 'qa'
          ? item.topic || item.question
          : item.title || item.theme,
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

  if (selected.length === 0 && candidates.length > 0) {
    const fallbackLimit = Math.min(4, retrieval.maxCandidates);
    for (const candidate of candidates) {
      if (selected.length >= fallbackLimit) break;
      const rawText = candidate.type === 'qa' ? candidate.item.answer : candidate.item.text;
      tryAdd(candidate.type, candidate.item, rawText);
    }
  }

  if (selected.length === 0) {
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
    ...new Set((top?.matchedTerms ?? []).map((matched) => matched.kind))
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
  const deeperMaterial = normalizeDeeperMaterial(
    config.deeperMaterial ??
      config.deeperMaterialLink ??
      config.deepDive ??
      config.advancedMaterial ??
      config.terms?.deeperMaterial
  );
  const configuredNoAnswerText =
    config.noAnswerText ?? config.noAnswerMessage ?? config.messages?.noAnswer;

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
    const baseKnownLinks = snapshot.knownLinks;
    const knownLinks = [...baseKnownLinks];
    for (const link of deeperMaterial.links) {
      if (
        !knownLinks.some(
          (entry) => entry.address === link.address && entry.name === link.name
        )
      ) {
        knownLinks.push(link);
      }
    }
    const baseTokenSet = snapshot.baseTokenSet;
    const sanitizeOptions = snapshot.sanitizeOptions;
    const noAnswerText =
      options.noAnswerText ?? options.noAnswerMessage ?? configuredNoAnswerText;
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
    let resultLevel = detectLevel(question, options.context);
    let queryTokens = analyzed.tokens.filter(Boolean);
    if (queryTokens.length === 0) {
      queryTokens = tokenize(question);
    }

    const getEffectiveDeeperMaterial = (candidates = []) => {
      if (deeperMaterial.text || deeperMaterial.links.length > 0) return deeperMaterial;
      const links = [];
      const addLink = (link) => {
        if (!link || !link.name || !link.address) return;
        if (links.some((entry) => entry.name === link.name && entry.address === link.address)) return;
        links.push({ name: String(link.name), address: String(link.address) });
      };
      for (const candidate of (candidates ?? []).slice(0, 5)) {
        for (const link of candidate.item?.links ?? []) addLink(link);
      }
      if (links.length === 0) {
        for (const link of baseKnownLinks.slice(0, 2)) addLink(link);
      }
      return { text: '', links };
    };

    const buildNoAnswerResult = (candidates = [], extra = {}) =>
      buildNoAnswer({
        query: question,
        queryNorm: queryPhrase,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks,
        level: resultLevel,
        noAnswerText: extra.noAnswerText ?? noAnswerText,
        clarificationQuestion: extra.clarificationQuestion,
        internalIds: sanitizeOptions.internalIds,
        internalTitles: sanitizeOptions.internalTitles,
        context: options.context,
        deeperMaterial: getEffectiveDeeperMaterial(candidates)
      });

    const gateText = (rawText, rawLinks = []) => {
      const cleaned = sanitizeText(rawText, {
        links: rawLinks ?? [],
        knownLinks,
        ...sanitizeOptions
      });
      let text = cleaned.text;
      let links = cleaned.links;
      if (containsProviderOrQuotaMention(text)) {
        return { rejected: true, text: '', links: [] };
      }
      const leaks = findBackstageLeaks(text, { internalIds: sanitizeOptions.internalIds });
      if (leaks.length > 0) {
        const recomposedRaw = removeBackstageSentences(text, {
          internalIds: sanitizeOptions.internalIds
        });
        if (!recomposedRaw) return { rejected: true, text: '', links: [] };
        const recomposed = sanitizeText(recomposedRaw, {
          links,
          knownLinks,
          ...sanitizeOptions
        });
        if (
          !recomposed.text ||
          findBackstageLeaks(recomposed.text, { internalIds: sanitizeOptions.internalIds }).length > 0
        ) {
          return { rejected: true, text: '', links: [] };
        }
        text = recomposed.text;
        links = recomposed.links;
      }
      if (containsProviderOrQuotaMention(text)) {
        return { rejected: true, text: '', links: [] };
      }
      return { rejected: !text, text, links };
    };

    const appendAdvancedDirection = (text, links, level, candidates = []) => {
      if (level !== 'avancado' && level !== 'tecnico') return { text, links };
      const material = getEffectiveDeeperMaterial(candidates);
      if (!material.text && material.links.length === 0) return { text, links };
      const normalizedText = normalizeText(text);
      const missingParts = [];
      if (material.text && !normalizedText.includes(normalizeText(material.text))) {
        missingParts.push(material.text);
      }
      const nextLinks = [...links];
      for (const link of material.links) {
        const alreadyMentioned =
          normalizedText.includes(normalizeText(link.name)) ||
          normalizedText.includes(normalizeText(link.address));
        const alreadyLinked = nextLinks.some(
          (entry) => entry.address === link.address && entry.name === link.name
        );
        if (!alreadyMentioned && !alreadyLinked) {
          missingParts.push(link.name);
        }
        if (!alreadyLinked) nextLinks.push(link);
      }
      if (missingParts.length === 0) return { text, links: nextLinks };
      const direction = `Para aprofundar: ${missingParts.join('; ')}.`;
      return { text: `${text} ${direction}`.trim(), links: nextLinks };
    };

    const finalize = (
      result,
      { candidates = [], exact = false, direct = false, coverage, route, decision } = {}
    ) => {
      let out = { ...result };
      let gatedFallback = false;
      if (typeof out.text === 'string') {
        const gated = gateText(out.text, out.links ?? []);
        if (gated.rejected) {
          out = buildNoAnswerResult(candidates, {
            clarificationQuestion: undefined,
            noAnswerText: out.semResposta
              ? 'Não foi capaz de encontrar uma resposta para a pergunta.'
              : undefined
          });
          gatedFallback = true;
        } else {
          out.text = gated.text;
          out.links = gated.links;
        }
      }
      if (out.ok !== false && out.semResposta !== true && typeof out.text === 'string') {
        const directed = appendAdvancedDirection(
          out.text,
          out.links ?? [],
          out.level ?? resultLevel,
          candidates
        );
        const postGate = gateText(directed.text, directed.links);
        if (postGate.rejected) {
          out = buildNoAnswerResult(candidates, {
            clarificationQuestion: undefined,
            noAnswerText: 'Não foi capaz de encontrar uma resposta para a pergunta.'
          });
          gatedFallback = true;
        } else {
          out.text = postGate.text;
          out.links = postGate.links;
          const formatted = formatMessageParts(out.text);
          out.parts = formatted.parts;
          out.text = formatted.text;
        }
      }
      if (!out.parts && typeof out.text === 'string') {
        out.parts = [out.text];
      }
      const evidence =
        out.evidence ??
        computeEvidence(candidates, {
          exact: gatedFallback ? false : exact,
          direct: gatedFallback ? false : direct,
          weightedCoverageOverride: gatedFallback ? undefined : coverage
        });
      const finalResult = { ...out, evidence, level: out.level ?? resultLevel };
      finalResult.contextSummary = buildUpdatedContextSummary({
        question,
        level: finalResult.level,
        context: options.context,
        base,
        candidates,
        result: finalResult
      });
      finalResult.summary = finalResult.contextSummary;
      const effectiveRoute = gatedFallback ? 'no-answer' : route;
      if (retrieval.debug && effectiveRoute && !finalResult.diagnostics) {
        finalResult.diagnostics = buildDiagnostics({
          route: effectiveRoute,
          candidates,
          decision: gatedFallback ? { weightedCoverage: 0 } : decision,
          retrieval
        });
      }
      if (warnings && warnings.length > 0) finalResult.warnings = warnings;
      return finalResult;
    };

    const exactQa = question.trim() ? findExactQA(queryPhrase, base) : null;
    if (exactQa) {
      const cleaned = sanitizeText(exactQa.answer, {
        links: exactQa.links ?? [],
        knownLinks,
        ...sanitizeOptions
      });
      if (cleaned.text) {
        const exactResult = {
          ok: true,
          semResposta: false,
          text: cleaned.text,
          links: cleaned.links,
          source: 'direct',
          match: 'qa',
          items: [{ type: 'qa', id: exactQa.id, question: exactQa.question, topic: exactQa.topic }]
        };
        if (retrieval.debug) {
          exactResult.diagnostics = {
            route: 'direct',
            topCandidateIds: [exactQa.id],
            topCandidates: [],
            weightedCoverage: 1,
            margin: null,
            matchedTermKinds: []
          };
        }
        return finalize(exactResult, {
          exact: true,
          route: 'direct',
          decision: { weightedCoverage: 1 }
        });
      }
    }

    if (question.trim() && resolved.ambiguities.length > 0) {
      const clarification = buildNoAnswerResult([]);
      return finalize(clarification, {
        candidates: [],
        route: 'no-answer',
        decision: { weightedCoverage: 0 }
      });
    }

    if (!question.trim() || queryTokens.length === 0) {
      const noAnswer = buildNoAnswerResult([]);
      return finalize(noAnswer, {
        candidates: [],
        route: 'no-answer',
        decision: { weightedCoverage: 0 }
      });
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

    resultLevel = detectLevel(question, options.context);

    const direct = answerDirect({
      queryPhrase,
      question,
      queryTerms: analyzed.terms,
      candidates,
      knownLinks,
      sanitizeOptions,
      base,
      retrieval,
      exactQa: null
    });
    if (direct) {
      return finalize(
        {
          ok: true,
          semResposta: false,
          text: direct.text,
          links: direct.links,
          source: 'direct',
          match: direct.match,
          items: direct.items
        },
        {
          candidates,
          direct: true,
          coverage: direct.decision?.weightedCoverage,
          route: direct.match === 'combined' ? 'combined' : 'direct',
          decision: direct.decision
        }
      );
    }

    const weakThreshold = retrieval.weakEvidenceCoverage ?? 0.05;
    const topCandidate = candidates[0];
    if (
      topCandidate &&
      (!hasDiscriminativeMatch(topCandidate) || topCandidate.weightedCoverage < weakThreshold)
    ) {
      const clarification = buildNoAnswerResult(candidates, {
        clarificationQuestion: 'Sobre qual assunto você gostaria de saber?'
      });
      return finalize(clarification, {
        candidates,
        route: 'no-answer',
        decision: { weightedCoverage: topCandidate.weightedCoverage }
      });
    }

    if (modelInitError) {
      return finalize(
        {
          ok: false,
          error: toErrorPayload(modelInitError, modelApiKey)
        },
        { candidates, route: 'error' }
      );
    }

    if (!modelClient) {
      const noAnswer = buildNoAnswerResult(candidates);
      return finalize(noAnswer, {
        candidates,
        route: 'no-answer',
        decision: { weightedCoverage: noAnswer.evidence?.weightedCoverage }
      });
    }

    const responseLevel = resultLevel;
    const evidence = selectModelEvidence(candidates, base, retrieval);
    const request = assembleModelRequest({
      question,
      level: responseLevel,
      context: options.context,
      candidates,
      evidence,
      base,
      terms,
      termContext,
      writingRules,
      config,
      deeperMaterial
    });

    let response;
    try {
      response = await modelClient.complete({
        system: request.system,
        messages: request.messages
      });
    } catch (error) {
      return finalize(
        {
          ok: false,
          error: toErrorPayload(error, modelApiKey)
        },
        { candidates, route: 'error' }
      );
    }

    const parsed = parseModelResponse(response?.text);
    if (parsed.noAnswer) {
      const noAnswer = buildNoAnswerResult(candidates);
      return finalize(
        { ...noAnswer, level: responseLevel },
        {
          candidates,
          route: 'no-answer',
          decision: { weightedCoverage: noAnswer.evidence?.weightedCoverage }
        }
      );
    }

    const repaired = repairTruncatedModelText(parsed.text);
    if (repaired.status === 'incomplete') {
      const error = new RagMotorError({
        type: ERROR_TYPES.TEMPORARY,
        message: 'Resposta do modelo incompleta ou cortada.',
        retryable: true,
        ownerProblem: false
      });
      return finalize(
        {
          ok: false,
          error: error.toJSON()
        },
        { candidates, route: 'error' }
      );
    }

    const cleaned = sanitizeText(repaired.text, {
      knownLinks,
      ...sanitizeOptions
    });
    if (!cleaned.text) {
      const noAnswer = buildNoAnswerResult(candidates);
      return finalize(
        { ...noAnswer, level: responseLevel },
        {
          candidates,
          route: 'no-answer',
          decision: { weightedCoverage: noAnswer.evidence?.weightedCoverage }
        }
      );
    }

    return finalize(
      {
        ok: true,
        semResposta: false,
        text: cleaned.text,
        links: cleaned.links,
        source: 'model',
        level: responseLevel
      },
      { candidates, route: 'model' }
    );
  }

  return {
    ask,
    updateBase,
    getTopics: () => [...(snapshot.base.topics ?? [])],
    getStats
  };
}

export { ERROR_TYPES };
