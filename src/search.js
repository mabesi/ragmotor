import { normalizeText, singularize, tokensMatch, tokenize } from './normalizer.js';
import { stringSimilarity } from './similarity.js';

function findTokenPositions(token, targetTokens) {
  const positions = [];
  for (let index = 0; index < targetTokens.length; index += 1) {
    if (tokensMatch(token, targetTokens[index])) positions.push(index);
  }
  return positions;
}

function scoreText(queryTokens, targetTokens, queryNorm, targetNorm) {
  if (queryTokens.length === 0 || targetTokens.length === 0) {
    return { score: 0, coverage: 0, order: 0, proximity: 0, matched: [] };
  }

  const matched = [];
  const usedTarget = new Set();
  let orderedMatches = 0;
  let lastPosition = -1;

  for (const queryToken of queryTokens) {
    const positions = findTokenPositions(queryToken, targetTokens);
    if (positions.length === 0) continue;
    matched.push(queryToken);
    const best = positions.find((position) => position > lastPosition) ?? positions[0];
    if (best > lastPosition) orderedMatches += 1;
    lastPosition = best;
    for (const position of positions) usedTarget.add(position);
  }

  const coverage = matched.length / queryTokens.length;
  const order = queryTokens.length <= 1 ? coverage : orderedMatches / queryTokens.length;

  // Minimal window containing matched query tokens rewards words close together.
  const matchedPositions = [];
  for (const queryToken of queryTokens) {
    const positions = findTokenPositions(queryToken, targetTokens);
    if (positions.length > 0) matchedPositions.push(positions[0]);
  }
  let proximity = coverage;
  if (matchedPositions.length > 1) {
    const sorted = [...matchedPositions].sort((a, b) => a - b);
    const span = sorted[sorted.length - 1] - sorted[0] + 1;
    const idealSpan = Math.max(queryTokens.length, sorted.length);
    proximity = span <= 0 ? coverage : Math.max(0, 1 - (span - idealSpan) / Math.max(idealSpan, 1));
    proximity = Math.min(1, Math.max(0, proximity)) * coverage;
  }

  let phraseBonus = 0;
  if (queryNorm && queryNorm.length >= 4 && targetNorm.includes(queryNorm)) {
    phraseBonus = 1;
  } else if (queryTokens.length > 1) {
    let bigrams = 0;
    for (let index = 0; index < queryTokens.length - 1; index += 1) {
      const a = queryTokens[index];
      const b = queryTokens[index + 1];
      for (let position = 0; position < targetTokens.length - 1; position += 1) {
        if (tokensMatch(a, targetTokens[position]) && tokensMatch(b, targetTokens[position + 1])) {
          bigrams += 1;
          break;
        }
      }
    }
    phraseBonus = bigrams / (queryTokens.length - 1);
  }

  const score = 0.55 * coverage + 0.2 * order + 0.15 * proximity + 0.1 * phraseBonus;
  return { score, coverage, order, proximity, phraseBonus, matched, usedTarget: [...usedTarget] };
}

function overlapCount(tokensA, tokensB) {
  let count = 0;
  for (const token of tokensA) {
    if (tokensB.some((other) => tokensMatch(token, other))) count += 1;
  }
  return count;
}

function contextTokens(context) {
  if (!context) return { tokens: [], topicTokens: [] };
  const parts = [];
  const interactions = Array.isArray(context.interactions)
    ? context.interactions.slice(-4)
    : Array.isArray(context.recent)
      ? context.recent.slice(-4)
      : [];
  for (const interaction of interactions) {
    if (typeof interaction === 'string') parts.push(interaction);
    else if (interaction && typeof interaction === 'object') {
      parts.push(
        interaction.question ?? '',
        interaction.answer ?? '',
        interaction.text ?? '',
        interaction.content ?? ''
      );
    }
  }
  if (typeof context.text === 'string') parts.push(context.text);
  if (typeof context.summary === 'string') parts.push(context.summary);
  else if (context.summary && typeof context.summary === 'object') {
    parts.push(context.summary.topic ?? '', context.summary.level ?? '');
  }
  if (context.topic) parts.push(String(context.topic));
  const all = tokenize(parts.join(' '));
  const topicSource = typeof context.topic === 'string'
    ? context.topic
    : context.summary && typeof context.summary === 'object'
      ? String(context.summary.topic ?? '')
      : '';
  return { tokens: all, topicTokens: tokenize(topicSource) };
}

export function searchBase({ query, queryTokens, queryNorm, base, context }) {
  const contextInfo = contextTokens(context);
  const queryNormText = queryNorm || normalizeText(query);

  const qaResults = base.qa.map((item) => {
    const question = scoreText(queryTokens, item.questionTokens, queryNormText, item.questionNorm);
    const answer = scoreText(queryTokens, item.answerTokens, queryNormText, item.answerNorm);
    const contextBoost = contextInfo.tokens.length
      ? 0.12 * (overlapCount(contextInfo.tokens, item.questionTokens) / Math.max(queryTokens.length, 1))
      : 0;
    const topicBoost = contextInfo.topicTokens.length && item.topic
      ? 0.15 * (overlapCount(contextInfo.topicTokens, tokenize(item.topic)) / Math.max(contextInfo.topicTokens.length, 1))
      : 0;
    return {
      type: 'qa',
      item,
      questionScore: question.score,
      answerScore: answer.score,
      questionCoverage: question.coverage,
      answerCoverage: answer.coverage,
      questionSimilarity: stringSimilarity(queryNormText, item.questionNorm),
      coverage: Math.max(question.coverage, answer.coverage),
      score: 1.6 * question.score + 0.8 * answer.score + contextBoost + topicBoost
    };
  });

  const chunkResults = base.chunks.map((chunk) => {
    const body = scoreText(queryTokens, chunk.textTokens, queryNormText, chunk.textNorm);
    const title = scoreText(queryTokens, chunk.titleTokens, queryNormText, chunk.titleNorm);
    const contextBoost = contextInfo.tokens.length
      ? 0.1 * (overlapCount(contextInfo.tokens, chunk.textTokens) / Math.max(queryTokens.length, 1))
      : 0;
    const topicBoost = contextInfo.topicTokens.length
      ? 0.12 * (overlapCount(contextInfo.topicTokens, tokenize(`${chunk.theme} ${chunk.title}`)) /
          Math.max(contextInfo.topicTokens.length, 1))
      : 0;
    return {
      type: 'chunk',
      item: chunk,
      bodyScore: body.score,
      titleScore: title.score,
      bodyCoverage: body.coverage,
      titleCoverage: title.coverage,
      coverage: Math.max(body.coverage, title.coverage),
      score: body.score + 0.35 * title.score + contextBoost + topicBoost
    };
  });

  return [...qaResults, ...chunkResults].sort((a, b) => b.score - a.score);
}

export function searchNearbyQuestions(queryTokens, queryNorm, base, limit = 3) {
  return base.qa
    .map((item) => ({
      question: item.question,
      answer: item.answer,
      score: scoreText(queryTokens, item.questionTokens, queryNorm, item.questionNorm).score +
        0.25 * stringSimilarity(queryNorm, item.questionNorm)
    }))
    .filter((entry) => entry.score > 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export { scoreText, contextTokens };
