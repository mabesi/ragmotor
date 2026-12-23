import { prepareBase } from './base.js';
import { buildLexicon, resolveQuestion } from './lexicon.js';
import { normalizeText, tokenize } from './normalizer.js';
import { searchBase } from './search.js';
import { answerDirect } from './direct.js';
import { buildNoAnswer } from './no-answer.js';
import { extractKnownLinksFromBase, sanitizeText } from './sanitize.js';
import { detectTermInconsistencies } from './terms.js';
import { assembleModelRequest, detectLevel, parseModelResponse } from './model/prompt.js';
import { createModelClient } from './model/adapters.js';
import { classifyProviderError, ERROR_TYPES, RagMotorError, redactSecret } from './errors.js';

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

export function createRagMotor(config = {}) {
  if (!config || typeof config !== 'object') {
    throw new TypeError('Configuracao do ragmotor invalida.');
  }

  const lexicon = buildLexicon({
    terms: config.terms,
    synonyms: config.synonyms,
    extraWords: config.extraWords ?? []
  });
  const base = prepareBase(config.base ?? {});
  const knownLinks = extractKnownLinksFromBase(base);
  const baseTokenSet = new Set();
  for (const item of base.qa) {
    for (const token of [...item.questionTokens, ...item.answerTokens]) baseTokenSet.add(token);
  }
  for (const chunk of base.chunks) {
    for (const token of [...chunk.textTokens, ...chunk.titleTokens]) baseTokenSet.add(token);
  }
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

  async function ask(question, options = {}) {
    if (typeof question !== 'string') {
      throw new TypeError('A pergunta deve ser uma string.');
    }

    const warnings = detectTermInconsistencies({
      terms,
      synonyms,
      termContext,
      base,
      context: options.context
    });

    const resolved = resolveQuestion(question, lexicon, { knownTokens: baseTokenSet });
    const queryNorm = normalizeText(question);
    let queryTokens = resolved.tokens.filter(Boolean);
    if (queryTokens.length === 0) {
      queryTokens = tokenize(question);
    }

    if (question.trim() && resolved.ambiguities.length > 0) {
      // Exact stored question still answers directly; otherwise do not guess the topic.
      const exactQa = base.qa.find((item) => item.questionNorm === queryNorm);
      if (exactQa) {
        const cleaned = sanitizeText(exactQa.answer, {
          links: exactQa.links ?? [],
          knownLinks
        });
        return ensureWarnings(
          {
            ok: true,
            semResposta: false,
            text: cleaned.text,
            links: cleaned.links,
            source: 'direct',
            match: 'qa',
            items: [{ type: 'qa', id: exactQa.id, question: exactQa.question, topic: exactQa.topic }]
          },
          warnings
        );
      }
      const clarification = buildNoAnswer({
        query: question,
        queryNorm,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates: [],
        contact,
        knownLinks
      });
      return ensureWarnings(clarification, warnings);
    }

    if (!question.trim() || queryTokens.length === 0) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates: [],
        contact,
        knownLinks
      });
      return ensureWarnings(noAnswer, warnings);
    }

    const candidates = searchBase({
      query: question,
      queryTokens,
      queryNorm,
      base,
      context: options.context
    });

    const direct = answerDirect({
      queryNorm,
      queryTokens,
      candidates,
      knownLinks
    });
    if (direct) {
      return ensureWarnings(
        {
          ok: true,
          semResposta: false,
          text: direct.text,
          links: direct.links,
          source: 'direct',
          match: direct.match,
          items: direct.items
        },
        warnings
      );
    }

    if (modelInitError) {
      return ensureWarnings(
        {
          ok: false,
          error: toErrorPayload(modelInitError, modelApiKey)
        },
        warnings
      );
    }

    if (!modelClient) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks
      });
      return ensureWarnings(noAnswer, warnings);
    }

    const topCandidate = candidates[0];
    const topicHint = topCandidate
      ? topCandidate.type === 'qa'
        ? topCandidate.item.topic
        : `${topCandidate.item.theme} ${topCandidate.item.title}`
      : '';
    const level = detectLevel(question, options.context, topicHint);
    const request = assembleModelRequest({
      question,
      level,
      context: options.context,
      candidates,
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
      return ensureWarnings(
        {
          ok: false,
          error: toErrorPayload(error, modelApiKey)
        },
        warnings
      );
    }

    const parsed = parseModelResponse(response?.text);
    if (parsed.noAnswer) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks
      });
      return ensureWarnings({ ...noAnswer, level }, warnings);
    }

    const cleaned = sanitizeText(parsed.text, { knownLinks });
    if (!cleaned.text) {
      const noAnswer = buildNoAnswer({
        query: question,
        queryNorm,
        queryTokens,
        resolutions: resolved.resolutions,
        ambiguities: resolved.ambiguities,
        lexicon,
        base,
        candidates,
        contact,
        knownLinks
      });
      return ensureWarnings({ ...noAnswer, level }, warnings);
    }

    return ensureWarnings(
      {
        ok: true,
        semResposta: false,
        text: cleaned.text,
        links: cleaned.links,
        source: 'model',
        level
      },
      warnings
    );
  }

  return {
    ask,
    getTopics: () => [...(base.topics ?? [])],
    getStats: () => ({
      qaCount: base.qa.length,
      chunkCount: base.chunks.length,
      topicCount: base.topics.length,
      modelConfigured: Boolean(modelClient)
    })
  };
}

export { ERROR_TYPES };
