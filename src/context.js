import { normalizeText, tokenize } from './normalizer.js';

export const CONTEXT_MAX_INTERACTIONS = 8;

function normalizeInteraction(raw) {
  if (typeof raw === 'string') {
    const text = raw.trim();
    return text ? { role: 'user', text } : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  if (raw.question || raw.answer) {
    return {
      question: String(raw.question ?? '').trim(),
      answer: String(raw.answer ?? '').trim()
    };
  }
  const role = String(raw.role ?? raw.from ?? 'user').toLowerCase();
  const text = String(raw.text ?? raw.content ?? raw.message ?? '').trim();
  if (!text) return null;
  return { role, text };
}

export function getContextInteractions(context) {
  const source = Array.isArray(context?.interactions)
    ? context.interactions
    : Array.isArray(context?.recent)
      ? context.recent
      : [];
  return source
    .slice(-CONTEXT_MAX_INTERACTIONS)
    .map(normalizeInteraction)
    .filter(Boolean);
}

export function normalizeSummary(summary) {
  if (!summary) return {};
  if (typeof summary === 'string') {
    const text = summary.trim();
    return text ? { text } : {};
  }
  if (typeof summary !== 'object' || Array.isArray(summary)) return {};
  return { ...summary };
}

function formatSummaryLabel(summary) {
  const parts = [];
  if (summary.level) parts.push(`nivel=${summary.level}`);
  if (summary.topic) parts.push(`tema=${summary.topic}`);
  if (summary.topicChanged && summary.previousTopic && summary.topic) {
    parts.push(`mudanca de tema: ${summary.previousTopic} -> ${summary.topic}`);
  } else if (Array.isArray(summary.topicChanges) && summary.topicChanges.length > 0) {
    const last = summary.topicChanges[summary.topicChanges.length - 1];
    if (last && typeof last === 'object' && last.from && last.to) {
      parts.push(`mudanca de tema: ${last.from} -> ${last.to}`);
    }
  }
  if (summary.text) parts.push(String(summary.text));
  if (summary.summary) parts.push(String(summary.summary));
  return parts.filter(Boolean).join(', ');
}

export function formatContextSummary(summary) {
  const normalized = normalizeSummary(summary);
  return formatSummaryLabel(normalized);
}

export function extractPreviousOffers(context) {
  const summary = normalizeSummary(context?.summary);
  const suggestions = new Set();
  const contactKeys = new Set();
  let contactOffered = false;

  const addSuggestion = (value) => {
    if (value === undefined || value === null) return;
    const text = typeof value === 'object'
      ? String(value.value ?? value.question ?? value.topic ?? value.label ?? '').trim()
      : String(value).trim();
    if (!text) return;
    const key = normalizeText(text);
    if (key) suggestions.add(key);
  };

  const addContact = (value) => {
    if (value === undefined || value === null) return;
    contactOffered = true;
    if (typeof value === 'object') {
      const name = String(value.name ?? value.label ?? '').trim();
      const address = String(value.address ?? value.url ?? value.href ?? '').trim();
      if (name) contactKeys.add(normalizeText(name));
      if (address) contactKeys.add(normalizeText(address));
      return;
    }
    const text = String(value).trim();
    if (!text) return;
    contactKeys.add(normalizeText(text));
    const markdown = text.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (markdown) {
      contactKeys.add(normalizeText(markdown[1]));
      contactKeys.add(normalizeText(markdown[2]));
    }
  };

  for (const field of [
    'lastSuggestions',
    'suggestedTopics',
    'lastTopics',
    'previousSuggestions',
    'suggestions',
    'topics',
    'options',
    'nearbyQuestions'
  ]) {
    const list = summary[field];
    if (Array.isArray(list)) list.forEach(addSuggestion);
  }
  if (summary.lastContact) addContact(summary.lastContact);

  const assistantTexts = [];
  for (const interaction of getContextInteractions(context)) {
    if (interaction.question || interaction.answer) {
      if (interaction.answer) assistantTexts.push(interaction.answer);
    } else if (interaction.role === 'assistant' || interaction.role === 'model') {
      assistantTexts.push(interaction.text);
    }
  }
  for (const text of assistantTexts) {
    const topicMatches = text.matchAll(/Posso ajudar com temas como:\s*([^.\n]+)/gi);
    for (const match of topicMatches) {
      for (const part of match[1].split(/\s*,\s*/)) addSuggestion(part);
    }
    const questionMatches = text.matchAll(/Talvez você queira perguntar:\s*"([^"]+)"/gi);
    for (const match of questionMatches) addSuggestion(match[1]);
    const optionMatches = text.matchAll(/não estava se referindo a ([^?\n]+)\?/gi);
    for (const match of optionMatches) {
      for (const part of match[1].split(/\s+ou\s+|\s*,\s*/)) addSuggestion(part);
    }
    const contactMatches = text.matchAll(/(?:entre em contato com|fale com|contato com)\s+([^.\n]+)/gi);
    for (const match of contactMatches) addContact(match[1].trim());
  }

  return { suggestions, contactKeys, contactOffered };
}

function detectTopicInQuestion(question, base) {
  const questionNorm = normalizeText(question);
  const questionTokens = new Set(tokenize(question));
  if (!questionNorm || questionTokens.size === 0) return '';
  const candidates = [];
  for (const topic of base?.topics ?? []) candidates.push(topic);
  for (const item of base?.qa ?? []) {
    if (item.topic) candidates.push(item.topic);
  }
  for (const chunk of base?.chunks ?? []) {
    if (chunk.theme) candidates.push(chunk.theme);
    if (chunk.title) candidates.push(chunk.title);
  }
  const unique = [...new Set(candidates.map((value) => String(value ?? '').trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  for (const topic of unique) {
    const normalized = normalizeText(topic);
    if (!normalized) continue;
    if (questionNorm === normalized || ` ${questionNorm} `.includes(` ${normalized} `)) return topic;
    const tokens = tokenize(topic);
    if (tokens.length > 0 && tokens.every((token) => questionTokens.has(token))) return topic;
  }
  return '';
}

function isFollowUpQuestion(question) {
  const rawTokens = tokenize(question, { keepStopwords: true });
  if (rawTokens.length <= 3) return true;
  if (/^\s*(e|mas|entao|agora|depois|tambem)\b/i.test(String(question ?? ''))) return true;
  return /\b(isso|isto|aquilo|ele|ela|esse|essa|este|esta|aquele|aquela|dele|dela|nisso|disso)\b/i.test(
    String(question ?? '')
  );
}

function deriveCurrentTopic({ question, base, candidates = [], result, previousTopic }) {
  const fromQuestion = detectTopicInQuestion(question, base);
  if (fromQuestion) return fromQuestion;
  const top = candidates?.[0];
  if (top) {
    const item = top.item ?? {};
    const candidateTopic = String(
      top.type === 'qa' ? item.topic ?? '' : item.theme || item.title || ''
    ).trim();
    if (candidateTopic) {
      const answered = result && result.semResposta === false;
      if (answered || top.weightedCoverage >= 0.12) return candidateTopic;
    }
  }
  if (previousTopic && isFollowUpQuestion(question)) return previousTopic;
  return previousTopic ? '' : '';
}

function sameTopic(a, b) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  return Boolean(na && nb && na === nb);
}

function collectCurrentOffers(result) {
  if (!result || !result.semResposta) return { suggestions: [], contact: null };
  const values = [];
  const seen = new Set();
  const add = (value) => {
    const text = String(value ?? '').trim();
    if (!text) return;
    const key = normalizeText(text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    values.push(text);
  };
  for (const suggestion of result.suggestions ?? []) add(suggestion);
  for (const topic of result.topics ?? []) add(topic);
  for (const option of result.options ?? []) add(option);
  for (const question of result.nearbyQuestions ?? []) add(question);
  let contact = result.contact
    ? {
        name: result.contact.name ?? null,
        address: result.contact.address ?? null
      }
    : null;
  if (!contact && /entre em contato com/i.test(String(result.text ?? ''))) {
    contact = { name: 'suporte', address: null };
  }
  return { suggestions: values.slice(0, 8), contact };
}

export function buildUpdatedContextSummary({
  question,
  level,
  context,
  base,
  candidates = [],
  result
}) {
  const previous = normalizeSummary(context?.summary);
  const contextTopic = typeof context?.topic === 'string' ? context.topic.trim() : '';
  const previousTopic = String(previous.topic ?? contextTopic ?? '').trim();
  const previousChanges = Array.isArray(previous.topicChanges)
    ? previous.topicChanges.filter(Boolean)
    : [];
  const currentTopic = deriveCurrentTopic({
    question,
    base,
    candidates,
    result,
    previousTopic
  });
  const topic = currentTopic || previousTopic || '';
  const topicChanged = Boolean(previousTopic && currentTopic && !sameTopic(previousTopic, currentTopic));
  const topicChanges = [...previousChanges];
  if (topicChanged) topicChanges.push({ from: previousTopic, to: currentTopic });
  const previousRecent = Array.isArray(previous.recentTopics)
    ? previous.recentTopics.filter((value) => typeof value === 'string' && value.trim())
    : [];
  const recentTopics = [...previousRecent];
  if (currentTopic && !sameTopic(recentTopics[recentTopics.length - 1], currentTopic)) {
    recentTopics.push(currentTopic);
  }
  const offers = collectCurrentOffers(result);
  const updated = {
    level,
    topic,
    previousTopic: topicChanged ? previousTopic : previous.previousTopic ?? undefined,
    topicChanged,
    topicChanges: topicChanges.slice(-4),
    recentTopics: recentTopics.slice(-4),
    lastSuggestions: offers.suggestions,
    lastContact: offers.contact,
    interactionCount: getContextInteractions(context).length
  };
  if (previous.text) updated.text = previous.text;
  if (previous.summary) updated.summary = previous.summary;
  return updated;
}

export { formatSummaryLabel };

export function normalizeDeeperMaterial(value) {
  const texts = [];
  const links = [];
  const seenTexts = new Set();
  const seenLinks = new Set();
  const addText = (text) => {
    const trimmed = String(text ?? '').trim();
    if (!trimmed) return;
    const key = normalizeText(trimmed);
    if (!key || seenTexts.has(key)) return;
    seenTexts.add(key);
    texts.push(trimmed);
  };
  const addLink = (name, address) => {
    const safeName = String(name ?? '').trim();
    const safeAddress = String(address ?? '').trim();
    if (!safeName || !safeAddress) return;
    const key = `${safeName}|${safeAddress}`;
    if (seenLinks.has(key)) return;
    seenLinks.add(key);
    links.push({ name: safeName, address: safeAddress });
  };
  const visit = (entry) => {
    if (entry === undefined || entry === null) return;
    if (typeof entry === 'string') {
      addText(entry);
      return;
    }
    if (Array.isArray(entry)) {
      entry.forEach(visit);
      return;
    }
    if (typeof entry !== 'object') return;
    if (Array.isArray(entry.links)) entry.links.forEach(visit);
    const address = entry.address ?? entry.url ?? entry.href ?? entry.endereco;
    const name = entry.name ?? entry.nome ?? entry.label ?? entry.titulo ?? entry.title;
    if (address) {
      addLink(name || String(address), address);
    }
    const text = entry.text ?? entry.description ?? entry.guidance ?? entry.direction;
    if (text) addText(text);
    else if (!address && name) addText(name);
  };
  visit(value);
  return { text: texts.join(' '), links };
}
