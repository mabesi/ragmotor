import { prepareBase } from './base.js';
import { buildLexicon } from './lexicon.js';
import { normalizeText, tokenize } from './normalizer.js';
import { searchBase } from './search.js';
import {
  answerDirect,
  findExactQA,
  findCompetitor,
  computeMargin,
  getQuestionPartCoverage,
  getQuestionPartCoverageForCandidates
} from './direct.js';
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

function buildSnapshot(rawBase, { lexicon, protectedTerms, expressions, terms }) {
  const prepared = prepareBase(rawBase ?? {}, {
    lexicon,
    protectedTerms,
    expressions,
    terms
  });
  return {
    base: prepared,
    expressions: prepared.expressions,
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

function buildQueryDiagnostics({ question, analyzed, resolved, candidates = [] }) {
  const original = String(question ?? '');
  const rawTokens = original.match(/[A-Za-zÀ-ÿ0-9]+/g) ?? [];
  const normalizedTokens = tokenize(original, { keepStopwords: true });
  const resolutions = resolved?.resolutions ?? [];
  const compoundExpressions = resolutions
    .filter((resolution) => resolution.layer === 'expression' || resolution.expression)
    .map((resolution) => ({
      text: resolution.original ?? resolution.term ?? '',
      unit: resolution.canonical ?? resolution.key ?? '',
      confidence: roundDiagnostic(resolution.confidence ?? 1)
    }));
  const expansionDetails = [];
  for (const resolution of resolutions) {
    if (resolution.layer === 'similarity' && !resolution.tie) {
      expansionDetails.push({
        original: resolution.original ?? '',
        expanded: resolution.term ?? resolution.canonical ?? '',
        layer: 'similarity',
        score: roundDiagnostic(resolution.score ?? 0)
      });
    }
  }
  for (const candidate of candidates) {
    for (const matched of candidate.matchedTerms ?? []) {
      if (!matched.expandedTerm) continue;
      expansionDetails.push({
        original: matched.original ?? matched.term,
        expanded: matched.expandedTerm,
        layer: 'fuzzy-expansion',
        score: roundDiagnostic(matched.weight ?? 0)
      });
    }
  }
  const uniqueExpansions = [];
  const seenExpansions = new Set();
  for (const detail of expansionDetails) {
    const key = `${detail.original}|${detail.expanded}|${detail.layer}`;
    if (seenExpansions.has(key)) continue;
    seenExpansions.add(key);
    uniqueExpansions.push(detail);
  }
  const matchedByAnyCandidate = new Set();
  for (const candidate of candidates) {
    for (const matched of candidate.matchedTerms ?? []) matchedByAnyCandidate.add(matched.term);
  }
  const unmatchedSet = new Set();
  for (const resolution of resolutions) {
    if (resolution.layer === 'none') {
      const value = resolution.original ?? resolution.canonical ?? '';
      if (value) unmatchedSet.add(value);
    }
  }
  for (const term of analyzed?.terms ?? []) {
    if (matchedByAnyCandidate.has(term.surface)) continue;
    const value = term.original ?? term.surface ?? '';
    if (value) unmatchedSet.add(value);
  }
  const unmatchedTokens = [...unmatchedSet];
  const relationResolutions = resolutions
    .filter(
      (resolution) =>
        resolution.relationType &&
        resolution.relationType !== 'expression' &&
        resolution.layer !== 'exact'
    )
    .map((resolution) => ({
      original: resolution.original ?? '',
      canonical: resolution.canonical ?? '',
      relationType: resolution.relationType,
      confidence: roundDiagnostic(resolution.confidence ?? 1),
      directAuthorized: resolution.directAuthorized !== false
    }));
  return {
    original,
    normalized: analyzed?.normalized ?? normalizeText(original),
    normalizedWithPhrases: analyzed?.normalizedWithPhrases ?? '',
    tokens: rawTokens,
    normalizedTokens,
    resolvedTokens: (analyzed?.terms ?? []).map((term) => term.surface),
    stems: (analyzed?.terms ?? []).map((term) => term.stem),
    compoundExpressions,
    relations: relationResolutions,
    expansionsUsed: uniqueExpansions.map((entry) => entry.expanded),
    expansionDetails: uniqueExpansions,
    unmatchedTokens
  };
}

function buildStrategyScores(candidate) {
  const scores = {
    exact: 0,
    synonym: 0,
    morphological: 0,
    abbreviation: 0,
    spelling_variant: 0,
    related: 0,
    broader: 0,
    narrower: 0,
    opposite: 0,
    expression: 0,
    stem: 0,
    fuzzy: 0,
    phraseBonus: candidate.phraseBonus ?? 0,
    proximityBonus: candidate.proximityBonus ?? 0,
    contextBoost: candidate.contextBoost ?? 0,
    topicBoost: candidate.topicBoost ?? 0
  };
  for (const matched of candidate.matchedTerms ?? []) {
    let key = matched.kind;
    if (matched.expression) key = 'expression';
    else if (matched.relationType && matched.relationType !== 'expression') {
      if (matched.relationType === 'equivalent') key = 'synonym';
      else if (matched.relationType in scores && matched.relationType !== 'spelling_variant') {
        key = matched.relationType;
      } else if (matched.relationType === 'spelling_variant' && matched.kind !== 'fuzzy') {
        key = 'spelling_variant';
      }
    }
    if (key === 'fuzzy-stem') key = 'fuzzy';
    if (!(key in scores)) key = 'exact';
    const contribution = (matched.idf ?? 0) * (matched.weight ?? 1);
    scores[key] = (scores[key] ?? 0) + contribution;
  }
  const rounded = {};
  for (const [key, value] of Object.entries(scores)) rounded[key] = roundDiagnostic(value);
  return rounded;
}

function diagnosticMatchedTerms(candidate) {
  return (candidate.matchedTerms ?? []).map((matched) => ({
    term: matched.term,
    original: matched.original ?? matched.term,
    kind: matched.kind,
    weight: roundDiagnostic(matched.weight),
    idf: roundDiagnostic(matched.idf),
    fields: matched.fields ?? [],
    resolutionLayer: matched.resolutionLayer ?? 'exact',
    relationType: matched.relationType ?? null,
    confidence: roundDiagnostic(matched.confidence ?? 1),
    directAuthorized: matched.directAuthorized !== false,
    expression: Boolean(matched.expression),
    ...(matched.expandedTerm ? { expandedTerm: matched.expandedTerm } : {}),
    weakFuzzyStem: Boolean(matched.weakFuzzyStem)
  }));
}

function diagnosticCandidate(candidate) {
  const fieldScores = {};
  for (const [field, score] of Object.entries(candidate.fieldScores ?? {})) {
    fieldScores[field] = roundDiagnostic(score);
  }
  const matchedTerms = diagnosticMatchedTerms(candidate);
  return {
    id: candidate.item?.id ?? null,
    type: candidate.type,
    score: roundDiagnostic(candidate.score),
    bm25Score: roundDiagnostic(candidate.bm25Score),
    weightedCoverage: roundDiagnostic(candidate.weightedCoverage),
    coverage: roundDiagnostic(candidate.coverage),
    strongFieldWeightedCoverage: roundDiagnostic(candidate.strongFieldWeightedCoverage ?? 0),
    bodyWeightedCoverage: roundDiagnostic(candidate.bodyWeightedCoverage ?? 0),
    phraseMatch: Boolean(candidate.phraseMatch),
    fieldScores,
    strategyScores: buildStrategyScores(candidate),
    relations: matchedTerms
      .filter((matched) => matched.relationType && matched.relationType !== 'expression')
      .map((matched) => ({
        term: matched.original,
        canonical: matched.term,
        relationType: matched.relationType,
        confidence: matched.confidence,
        directAuthorized: matched.directAuthorized
      })),
    expressions: matchedTerms
      .filter((matched) => matched.expression)
      .map((matched) => ({ text: matched.original, unit: matched.term })),
    matchedTerms
  };
}

function buildDiagnostics({
  route,
  candidates,
  decision,
  retrieval,
  queryInfo,
  rejectedCandidates = [],
  combined = null,
  composition = null,
  localEvidence = null,
  reasonCode = null,
  details = null,
  questionParts = [],
  finalResult = null
}) {
  const top = candidates?.[0] ?? null;
  const competitor = top ? findCompetitor(top, candidates ?? []) : null;
  const margin = decision?.margin ?? (top ? computeMargin(top, competitor, retrieval) : null);
  const topCandidates = (candidates ?? []).slice(0, 5).map(diagnosticCandidate);
  const matchedTermKinds = [
    ...new Set((top?.matchedTerms ?? []).map((matched) => matched.kind))
  ];
  const rejected = (rejectedCandidates ?? []).slice(0, 8).map((entry) => {
    const candidate = (candidates ?? []).find((item) => item.item?.id === entry.id);
    return {
      id: entry.id ?? null,
      type: entry.type ?? 'unknown',
      reasonCode: entry.reasonCode,
      score: roundDiagnostic(entry.score),
      weightedCoverage: roundDiagnostic(entry.weightedCoverage),
      strongFieldWeightedCoverage: roundDiagnostic(entry.strongFieldWeightedCoverage ?? 0),
      bodyWeightedCoverage: roundDiagnostic(entry.bodyWeightedCoverage ?? 0),
      margin:
        entry.margin && typeof entry.margin === 'object'
          ? {
              delta: roundDiagnostic(entry.margin.delta),
              ratio: roundDiagnostic(entry.margin.ratio),
              pass: Boolean(entry.margin.pass),
              competitorId: entry.margin.competitorId ?? null
            }
          : null,
      details: entry.details ?? {},
      ...(candidate
        ? {
            fieldScores: Object.fromEntries(
              Object.entries(candidate.fieldScores ?? {}).map(([field, score]) => [
                field,
                roundDiagnostic(score)
              ])
            ),
            strategyScores: buildStrategyScores(candidate),
            matchedTerms: diagnosticMatchedTerms(candidate)
          }
        : {})
    };
  });
  const rejectionCodes = [];
  const pushCode = (code) => {
    if (code && !rejectionCodes.includes(code)) rejectionCodes.push(code);
  };
  pushCode(reasonCode);
  pushCode(composition?.reasonCode);
  pushCode(combined?.reasonCode);
  for (const entry of rejected) pushCode(entry.reasonCode);
  const selectedIds = Array.isArray(localEvidence?.selectedItemIds)
    ? localEvidence.selectedItemIds
    : [];
  const selectedCandidates = selectedIds
    .map((id) => (candidates ?? []).find((candidate) => candidate.item?.id === id))
    .filter(Boolean)
    .map((candidate) => {
      const summary = diagnosticCandidate(candidate);
      return {
        id: summary.id,
        type: summary.type,
        score: summary.score,
        weightedCoverage: summary.weightedCoverage,
        fieldScores: summary.fieldScores,
        strategyScores: summary.strategyScores,
        matchedTerms: summary.matchedTerms
      };
    });
  const localAnswerEvidence = localEvidence
    ? {
        ...localEvidence,
        ...(finalResult?.evidence ? { evidence: finalResult.evidence } : {}),
        selectedCandidates
      }
    : null;
  return {
    route,
    reasonCode: reasonCode ?? composition?.reasonCode ?? null,
    rejectionCodes,
    query: queryInfo,
    details,
    topCandidateIds:
      topCandidates.length > 0
        ? topCandidates.map((candidate) => candidate.id)
        : Array.isArray(localEvidence?.selectedItemIds)
          ? [...localEvidence.selectedItemIds]
          : [],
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
    matchedTermKinds,
    rejectedCandidates: rejected,
    questionParts,
    combined: combined
      ? {
          attempted: combined.attempted !== false,
          succeeded: Boolean(combined.succeeded),
          reasonCode: combined.reasonCode ?? null,
          stage: combined.stage ?? null,
          pickIds: combined.pickIds ?? [],
          coverage: roundDiagnostic(combined.coverage)
        }
      : null,
    composition: composition
      ? {
          attempted: composition.attempted !== false,
          succeeded: Boolean(composition.succeeded),
          reasonCode: composition.reasonCode ?? null,
          stage: composition.stage ?? null,
          pickIds: composition.pickIds ?? [],
          coverage: roundDiagnostic(composition.coverage)
        }
      : null,
    localAnswerEvidence,
    ...(finalResult?.evidence ? { evidence: finalResult.evidence } : {})
  };
}

export function createRagMotor(config = {}) {
  if (!config || typeof config !== 'object') {
    throw new TypeError('Configuracao do ragmotor invalida.');
  }

  const retrieval = validateRetrievalConfig(config.retrieval);
  const configuredExpressions = config.expressions ?? config.terms?.expressions ?? [];
  const configuredRelations = config.relations ?? config.terms?.relations ?? [];
  const lexicon = buildLexicon({
    terms: config.terms,
    synonyms: config.synonyms,
    extraWords: config.extraWords ?? [],
    relations: configuredRelations,
    expressions: configuredExpressions
  });
  const protectedTerms = buildProtectedTermSet(config.terms, config.synonyms);

  let snapshot = buildSnapshot(config.base ?? {}, {
    lexicon,
    protectedTerms,
    expressions: configuredExpressions,
    terms: config.terms
  });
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
    const nextSnapshot = buildSnapshot(newBase, {
      lexicon,
      protectedTerms,
      expressions: configuredExpressions,
      terms: config.terms
    });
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
      protectedTerms,
      expressions: snapshot.expressions
    });
    const resolved = analyzed.resolved;
    const queryPhrase = analyzed.normalized;
    let resultLevel = detectLevel(question, options.context);
    let queryTokens = analyzed.tokens.filter(Boolean);
    if (queryTokens.length === 0) {
      queryTokens = tokenize(question);
    }
    const diagnosticFlow = {
      rejectedCandidates: [],
      combined: null,
      composition: null,
      localEvidence: null
    };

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
      { candidates = [], exact = false, direct = false, coverage, route, decision, reasonCode, details } = {}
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
      const effectiveReasonCode =
        reasonCode ??
        (gatedFallback ? 'OUTPUT_GATE_REJECTED' : undefined) ??
        diagnosticFlow.composition?.reasonCode ??
        null;
      if (retrieval.debug && effectiveRoute) {
        const queryInfo = buildQueryDiagnostics({ question, analyzed, resolved, candidates });
        const selectedIds = diagnosticFlow.localEvidence?.selectedItemIds ?? [];
        const selectedCandidatesForParts =
          selectedIds.length > 0
            ? (candidates ?? []).filter((candidate) => selectedIds.includes(candidate.item?.id))
            : [];
        const partCandidates =
          selectedCandidatesForParts.length > 0
            ? selectedCandidatesForParts
            : candidates?.slice(0, 1) ?? [];
        finalResult.diagnostics = buildDiagnostics({
          route: effectiveRoute,
          candidates,
          decision: gatedFallback ? { weightedCoverage: 0 } : decision,
          retrieval,
          queryInfo,
          rejectedCandidates: diagnosticFlow.rejectedCandidates,
          combined: diagnosticFlow.combined,
          composition: diagnosticFlow.composition,
          localEvidence: diagnosticFlow.localEvidence,
          reasonCode: effectiveReasonCode,
          details: details ?? null,
          questionParts: getQuestionPartCoverageForCandidates(
            question,
            analyzed.terms,
            partCandidates
          ),
          finalResult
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
        diagnosticFlow.localEvidence = {
          match: 'qa',
          reason: 'exact-question-or-alias',
          selectedItemIds: [exactQa.id],
          decision: { weightedCoverage: 1, margin: null }
        };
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
        decision: { weightedCoverage: 0 },
        reasonCode: 'AMBIGUOUS_CONCEPT',
        details: {
          ambiguities: resolved.ambiguities.map((entry) => ({
            token: entry.token,
            options: entry.options
          }))
        }
      });
    }

    if (!question.trim() || queryTokens.length === 0) {
      const noAnswer = buildNoAnswerResult([]);
      return finalize(noAnswer, {
        candidates: [],
        route: 'no-answer',
        decision: { weightedCoverage: 0 },
        reasonCode: 'NO_CANDIDATES',
        details: { stage: 'empty-query' }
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
      protectedTerms,
      expressions: snapshot.expressions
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
      exactQa: null,
      diagnostics: diagnosticFlow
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
      const topRejection = diagnosticFlow.rejectedCandidates.find(
        (entry) => entry.id === topCandidate.item.id
      );
      const weakReasonCode =
        topRejection?.reasonCode &&
        [
          'WEAK_FUZZY_MATCH',
          'NO_DISCRIMINATIVE_TERM',
          'LOW_QUERY_COVERAGE',
          'RELATION_NOT_DIRECT',
          'INSUFFICIENT_EVIDENCE'
        ].includes(topRejection.reasonCode)
          ? topRejection.reasonCode
          : !hasDiscriminativeMatch(topCandidate)
            ? 'NO_DISCRIMINATIVE_TERM'
            : 'INSUFFICIENT_EVIDENCE';
      const clarification = buildNoAnswerResult(candidates, {
        clarificationQuestion: 'Sobre qual assunto você gostaria de saber?'
      });
      return finalize(clarification, {
        candidates,
        route: 'no-answer',
        decision: { weightedCoverage: topCandidate.weightedCoverage },
        reasonCode: weakReasonCode,
        details: {
          weightedCoverage: roundDiagnostic(topCandidate.weightedCoverage),
          weakEvidenceCoverage: weakThreshold,
          discriminative: hasDiscriminativeMatch(topCandidate)
        }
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
      let reasonCode =
        diagnosticFlow.composition?.reasonCode ??
        diagnosticFlow.combined?.reasonCode ??
        diagnosticFlow.rejectedCandidates[0]?.reasonCode ??
        (candidates.length === 0 ? 'NO_CANDIDATES' : 'UNSUPPORTED_QUESTION');
      const noAnswer = buildNoAnswerResult(candidates);
      return finalize(noAnswer, {
        candidates,
        route: 'no-answer',
        decision: { weightedCoverage: noAnswer.evidence?.weightedCoverage },
        reasonCode,
        details: {
          modelConfigured: false,
          rejectedCandidateIds: diagnosticFlow.rejectedCandidates.map((entry) => entry.id)
        }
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
          decision: { weightedCoverage: noAnswer.evidence?.weightedCoverage },
          reasonCode: 'UNSUPPORTED_QUESTION',
          details: { stage: 'model-no-answer' }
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
          decision: { weightedCoverage: noAnswer.evidence?.weightedCoverage },
          reasonCode: 'UNSUPPORTED_QUESTION',
          details: { stage: 'empty-model-output' }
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
