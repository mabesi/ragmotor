import { findSimilarWordsForTokens } from './lexicon.js';
import { searchNearbyQuestions } from './search.js';
import { sanitizeText, findBackstageLeaks } from './sanitize.js';
import {
  extractPreviousOffers,
  normalizeSummary,
  normalizeDeeperMaterial,
  getContextInteractions
} from './context.js';
import { normalizeText, tokenize } from './normalizer.js';
import { normalizeComparable } from './similarity.js';
import { detectLevel } from './model/prompt.js';

export function formatOptionList(options) {
  const unique = [...new Set(options.filter(Boolean).map((option) => String(option).trim()))].filter(Boolean);
  if (unique.length === 0) return '';
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} ou ${unique[1]}`;
  return `${unique.slice(0, -1).join(', ')} ou ${unique[unique.length - 1]}`;
}

function defaultContact(contact) {
  if (!contact) return null;
  if (typeof contact === 'string') return { name: contact, address: null };
  if (typeof contact === 'object') {
    const name = String(contact.name ?? contact.nome ?? contact.label ?? '').trim();
    const address = String(contact.address ?? contact.url ?? contact.href ?? contact.endereco ?? '').trim();
    if (!name && !address) return null;
    return { name: name || address, address: address || null };
  }
  return null;
}

function buildAllowedVocabulary(base, lexicon) {
  const allowed = new Set();
  const add = (value) => {
    const normalized = normalizeComparable(value);
    if (normalized) allowed.add(normalized);
    const stem = normalizeComparable(value);
    if (stem) allowed.add(stem);
  };
  for (const token of base?.topics ?? []) add(token);
  for (const item of base?.qa ?? []) {
    for (const token of tokenize(
      `${item.question} ${item.answer} ${item.topic} ${(item.aliases ?? []).join(' ')} ${(item.keywords ?? []).join(' ')}`
    )) add(token);
  }
  for (const chunk of base?.chunks ?? []) {
    for (const token of tokenize(
      `${chunk.title} ${chunk.theme} ${chunk.text} ${(chunk.aliases ?? []).join(' ')} ${(chunk.keywords ?? []).join(' ')}`
    )) add(token);
  }
  return allowed;
}

function detectAskedTopicKeys(base, query) {
  const asked = new Set();
  const originalTokens = tokenize(query).map((token) => normalizeComparable(token));
  const queryTokenSet = new Set(originalTokens);
  const queryNorm = normalizeText(query);
  const rawTopics = new Set();
  for (const topic of base?.topics ?? []) rawTopics.add(topic);
  for (const item of base?.qa ?? []) {
    if (item.topic) rawTopics.add(item.topic);
  }
  for (const chunk of base?.chunks ?? []) {
    if (chunk.theme) rawTopics.add(chunk.theme);
    if (chunk.title) rawTopics.add(chunk.title);
  }
  for (const topic of rawTopics) {
    const normalized = normalizeText(topic);
    if (!normalized) continue;
    const tokens = tokenize(topic).map((token) => normalizeComparable(token));
    if (tokens.length === 0) continue;
    const allInQuery = tokens.every((token) => queryTokenSet.has(token));
    const exactPhrase = queryNorm && (queryNorm === normalized || ` ${queryNorm} `.includes(` ${normalized} `));
    if (allInQuery || exactPhrase) {
      asked.add(normalized);
      asked.add(normalizeComparable(topic));
    }
  }
  return asked;
}

function isAskedValue(value, askedKeys) {
  const normalized = normalizeText(value);
  const compact = normalizeComparable(value);
  return askedKeys.has(normalized) || askedKeys.has(compact);
}

function orderByLevel(items, requestedLevel, getLevel) {
  const requestedTechnical = requestedLevel === 'avancado' || requestedLevel === 'tecnico';
  const isPreferred = (item) => {
    const itemTechnical = ['avancado', 'tecnico'].includes(getLevel(item));
    return requestedTechnical ? itemTechnical : !itemTechnical;
  };
  const preferredItems = items.filter(isPreferred);
  const pool = preferredItems.length > 0 ? preferredItems : items;
  return [...pool].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

function topicLevel(topic, base) {
  const normalized = normalizeText(topic);
  const levels = [];
  for (const item of base?.qa ?? []) {
    if (normalizeText(item.topic ?? '') === normalized || normalizeText(item.question) === normalized) {
      levels.push(detectLevel(item.question, null, item.topic));
    }
  }
  for (const chunk of base?.chunks ?? []) {
    if (
      normalizeText(chunk.theme ?? '') === normalized ||
      normalizeText(chunk.title ?? '') === normalized
    ) {
      levels.push(detectLevel(`${chunk.title} ${chunk.theme}`, null, chunk.theme));
    }
  }
  if (levels.some((value) => value === 'avancado' || value === 'tecnico')) return 'avancado';
  if (levels.some((value) => value === 'intermediario')) return 'intermediario';
  return 'simples';
}

export function buildNoAnswer({
  query,
  queryNorm,
  queryTokens,
  resolutions = [],
  ambiguities = [],
  lexicon,
  base,
  candidates = [],
  contact,
  knownLinks = [],
  level = 'simples',
  noAnswerText,
  clarificationQuestion,
  internalIds = [],
  internalTitles = [],
  context,
  deeperMaterial
}) {
  const askedTopicKeys = detectAskedTopicKeys(base, query);
  const allowedVocabulary = buildAllowedVocabulary(base, lexicon);
  const previousOffers = extractPreviousOffers(context);
  const previousSummary = normalizeSummary(context?.summary);
  const normalizedPreviousSuggestions = previousOffers.suggestions;
  const isRepeatedSuggestion = (value) => {
    const key = normalizeText(value);
    return Boolean(key && normalizedPreviousSuggestions.has(key));
  };
  const isTechnicalLevel = level === 'avancado' || level === 'tecnico';
  const isSustainableValue = (value) => {
    if (!value) return false;
    if (findBackstageLeaks(value).length > 0) return false;
    return true;
  };

  const ambiguousOptions = ambiguities.flatMap((ambiguity) => ambiguity.options ?? []);
  let options = [...new Set(ambiguousOptions)];

  if (!isTechnicalLevel && options.length === 0) {
    const unknownTokens = resolutions
      .filter((resolution) => resolution.layer === 'none' || resolution.layer === 'similarity')
      .map((resolution) => resolution.original)
      .filter(Boolean);
    const similar = findSimilarWordsForTokens(unknownTokens, lexicon, { limit: 5, threshold: 0.72 });
    const similarTerms = similar
      .filter((item) => allowedVocabulary.has(normalizeComparable(item.term)) || allowedVocabulary.has(item.normalized))
      .map((item) => item.term);
    const resolvedTerms = resolutions
      .filter(
        (resolution) =>
          resolution.layer === 'similarity' &&
          resolution.term &&
          !resolution.tie &&
          (resolution.score ?? 0) >= 0.72
      )
      .filter(
        (resolution) =>
          allowedVocabulary.has(normalizeComparable(resolution.term)) ||
          allowedVocabulary.has(normalizeComparable(resolution.canonical ?? ''))
      )
      .map((resolution) => resolution.term);
    options = [...new Set([...resolvedTerms, ...similarTerms])]
      .filter((option) => !isAskedValue(option, askedTopicKeys))
      .filter((option) => !isRepeatedSuggestion(option) && isSustainableValue(option))
      .slice(0, 3);
  }

  const allTopics = [...new Set(base.topics ?? [])];
  const topicEntries = isTechnicalLevel
    ? []
    : allTopics
        .filter(
          (topic) =>
            !isAskedValue(topic, askedTopicKeys) &&
            !isRepeatedSuggestion(topic) &&
            isSustainableValue(topic)
        )
        .map((topic) => ({
          value: topic,
          level: topicLevel(topic, base),
          score: 0
        }));
  const topics = orderByLevel(topicEntries, level, (entry) => entry.level)
    .slice(0, 4)
    .map((entry) => entry.value);

  const nearbyRaw = (isTechnicalLevel
    ? []
    : searchNearbyQuestions(queryTokens, queryNorm, base, 8)
  )
    .filter((entry) => normalizeText(entry.question) !== normalizeText(query))
    .filter((entry) => !isRepeatedSuggestion(entry.question) && isSustainableValue(entry.question))
    .map((entry) => ({
      ...entry,
      level: detectLevel(entry.question)
    }));
  const nearby = orderByLevel(nearbyRaw, level, (entry) => entry.level)
    .slice(0, 2)
    .map((entry) => entry.question);

  const suggestionPool = [];
  for (const question of nearby) suggestionPool.push({ type: 'question', value: question });
  for (const topic of topics) suggestionPool.push({ type: 'topic', value: topic });
  const suggestions = [];
  const seenSuggestions = new Set();
  for (const item of suggestionPool) {
    if (isAskedValue(item.value, askedTopicKeys)) continue;
    const key = normalizeText(item.value);
    if (!key || seenSuggestions.has(key)) continue;
    seenSuggestions.add(key);
    suggestions.push(item.value);
    if (suggestions.length >= 4) break;
  }

  let contactInfo = defaultContact(contact);
  if (contactInfo) {
    const contactKeys = [contactInfo.name, contactInfo.address]
      .filter(Boolean)
      .map((value) => normalizeText(value));
    const repeatedContact =
      previousOffers.contactOffered ||
      contactKeys.some((key) => key && previousOffers.contactKeys.has(key));
    if (repeatedContact) contactInfo = null;
  }
  const messageParts = [
    typeof noAnswerText === 'string' && noAnswerText.trim()
      ? noAnswerText.trim()
      : 'Não foi capaz de encontrar uma resposta para a pergunta.'
  ];
  if (options.length > 0) {
    messageParts.push(`Por acaso você não estava se referindo a ${formatOptionList(options)}?`);
  }
  if (typeof clarificationQuestion === 'string' && clarificationQuestion.trim()) {
    messageParts.push(clarificationQuestion.trim());
  }

  const extraParts = [];
  if (isTechnicalLevel) {
    let summaryText = String(
      previousSummary.summary ?? previousSummary.text ?? previousSummary.topic ?? ''
    ).trim();
    if (!summaryText) {
      const assistantMessages = getContextInteractions(context)
        .filter((entry) => entry.answer || entry.role === 'assistant' || entry.role === 'model')
        .map((entry) => entry.answer ?? entry.text ?? '')
        .filter(Boolean);
      const lastAssistant = assistantMessages[assistantMessages.length - 1];
      if (lastAssistant) {
        summaryText = (lastAssistant.match(/[^.!?…]+[.!?…]?/) ?? [lastAssistant])[0].trim();
      }
    }
    if (summaryText) {
      const normalizedSummary = /[.!?…]$/.test(summaryText) ? summaryText : `${summaryText}.`;
      extraParts.push(`Resumo: ${normalizedSummary}`);
    }
    const hostMaterial = normalizeDeeperMaterial(deeperMaterial);
    const materialParts = [];
    if (hostMaterial.text) materialParts.push(hostMaterial.text);
    for (const link of hostMaterial.links) {
      materialParts.push(`[${link.name}](${link.address})`);
    }
    if (materialParts.length > 0) {
      const direction = materialParts.join(' ');
      extraParts.push(`Para aprofundar: ${/[.!?…]$/.test(direction) ? direction : `${direction}.`}`);
    }
  }
  if (topics.length > 0) {
    extraParts.push(`Posso ajudar com temas como: ${topics.join(', ')}.`);
  }
  if (nearby.length > 0) {
    extraParts.push(`Talvez você queira perguntar: "${nearby[0]}".`);
  }
  if (contactInfo) {
    const contactLabel = contactInfo.address
      ? `[${contactInfo.name}](${contactInfo.address})`
      : contactInfo.name;
    extraParts.push(`Se precisar, entre em contato com ${contactLabel}.`);
  } else if (
    topics.length === 0 &&
    nearby.length === 0 &&
    !isTechnicalLevel &&
    !defaultContact(contact) &&
    !previousOffers.contactOffered
  ) {
    extraParts.push('Se precisar, entre em contato com o suporte.');
  }

  const rawText = [messageParts.join(' '), ...extraParts].join(' ');
  const cleaned = sanitizeText(rawText, {
    knownLinks,
    internalIds,
    internalTitles
  });

  return {
    ok: true,
    semResposta: true,
    needsClarification:
      (options.length > 0 && ambiguities.length > 0) ||
      (typeof clarificationQuestion === 'string' && clarificationQuestion.trim().length > 0),
    text: cleaned.text,
    links: cleaned.links,
    options,
    suggestions,
    topics,
    nearbyQuestions: nearby,
    contact: contactInfo,
    source: 'none'
  };
}
