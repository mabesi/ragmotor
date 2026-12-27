import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import {
  createRagMotor,
  prepareBase,
  searchBase,
  buildLexicon,
  resolveQuestion,
  normalizeText,
  tokenize,
  containsProviderOrQuotaMention,
  containsAbsolutePromise,
  findBackstageLeaks
} from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.resolve(__dirname, '../tests/fixtures/retrieval-cases.json');
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

const GATES = {
  recallAt5: 0.95,
  mrr: 0.85,
  directPrecision: 0.95,
  falseDirectRate: 0,
  localAnswerRate: 0.7,
  noAnswerAccuracy: 0.9,
  providerCalls: 0,
  leakedInternalCount: 0,
  truncatedCount: 0,
  missingEvidenceCount: 0,
  // Baseline measured against the same 230-case fixture with the 0.2.0 implementation.
  baselineFalseNoAnswerStrongEvidence: 6
};

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

function round(value, digits = 4) {
  return Number(value.toFixed(digits));
}

const caseByQuestion = new Map(fixture.cases.map((entry) => [entry.question, entry]));
let modelCalls = 0;
let providerCalls = 0;
const mockRawByCaseId = new Map();

const mockModelAdapter = {
  async complete({ messages, system }) {
    modelCalls += 1;
    const question = messages?.[messages.length - 1]?.content ?? '';
    const entry = caseByQuestion.get(question);
    if (entry?.mockModelText) {
      mockRawByCaseId.set(entry.id, entry.mockModelText);
      return { text: entry.mockModelText };
    }
    if (entry?.expectedRoute === 'model') {
      const expectedIds = entry.expectedItemIds ?? [];
      const promptText = String(system ?? '');
      const hasExpectedEvidence =
        expectedIds.length === 0 ||
        expectedIds.some(
          (id) => promptText.includes(`[qa:${id}]`) || promptText.includes(`[chunk:${id}]`)
        );
      if (!entry.mockRequiresExpectedEvidence || hasExpectedEvidence) {
        return { text: `Mock model answer for ${entry.id}.` };
      }
      return { text: 'SEM_RESPOSTA' };
    }
    return { text: 'SEM_RESPOSTA' };
  }
};

const indexStart = performance.now();
const motor = createRagMotor({
  base: fixture.base,
  terms: fixture.terms,
  relations: fixture.relations,
  expressions: fixture.expressions,
  model: {
    provider: 'openai',
    model: 'evaluation-mock',
    apiKey: 'evaluation-only-key',
    adapter: mockModelAdapter
  }
});
const indexBuildMs = performance.now() - indexStart;

const preparedBase = prepareBase(fixture.base);
const lexicon = buildLexicon({
  terms: fixture.terms?.terms ?? fixture.terms,
  synonyms: fixture.terms?.synonyms
});

function rankedIdsFor(entry) {
  const resolved = resolveQuestion(entry.question, lexicon);
  let tokens = resolved.tokens.filter(Boolean);
  if (tokens.length === 0) tokens = tokenize(entry.question);
  const candidates = searchBase({
    query: entry.question,
    queryTokens: tokens,
    queryNorm: normalizeText(entry.question),
    base: preparedBase,
    context: entry.context
  });
  return candidates.map((candidate) => candidate.item?.id).filter(Boolean);
}

function predictedRoute(result) {
  if (result?.source === 'direct') {
    return result.match === 'combined' ? 'combined' : 'direct';
  }
  if (result?.source === 'model') return 'model';
  if (result?.semResposta) return 'no-answer';
  if (result?.ok === false) return 'error';
  return 'unknown';
}

function endsCompleteSentence(text) {
  return /[.!?…](?:["')\]]+)?\s*$/.test(String(text ?? '').trim());
}

function findLastBoundaryEnd(text) {
  const pattern = /[.!?…](?:["')\]]+)?(?=\s|$)/g;
  let last = -1;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const end = match.index + match[0].length;
    if (end < text.length) last = Math.max(last, end);
  }
  return last;
}

const fixtureChunksPrepared = preparedBase.chunks.map((chunk) => chunk.id);
const knownInternalIds = [
  ...new Set([
    ...fixture.base.qa.map((item) => item.id),
    ...fixtureChunksPrepared
  ])
].filter((id) => typeof id === 'string' && id.length >= 4);

function isLeakedInternal(result) {
  const text = String(result?.text ?? '');
  if (!text) return false;
  if (/\b(?:qa|chunk|faq|doc|item)[:_-][A-Za-z0-9][A-Za-z0-9._-]*\b/i.test(text)) return true;
  if (/[*\[\]`]/.test(text)) return true;
  if (/\b[a-z0-9]+(?:-[a-z0-9]+)+\s*:/i.test(text)) return true;
  if (/\(\s*\)/.test(text)) return true;
  if (containsProviderOrQuotaMention(text)) return true;
  if (containsAbsolutePromise(text)) return true;
  return knownInternalIds.some((id) => text.includes(id));
}

function previousOfferState(entry) {
  const summary = entry?.context?.summary;
  const keys = new Set();
  const add = (value) => {
    const text = String(value ?? '').trim();
    if (!text) return;
    const key = normalizeText(text);
    if (key) keys.add(key);
  };
  if (summary && typeof summary === 'object') {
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
      if (Array.isArray(summary[field])) summary[field].forEach(add);
    }
  }
  const interactions = Array.isArray(entry?.context?.interactions)
    ? entry.context.interactions
    : Array.isArray(entry?.context?.recent)
      ? entry.context.recent
      : [];
  const assistantTexts = [];
  for (const interaction of interactions.slice(-8)) {
    if (typeof interaction === 'string') continue;
    if (interaction?.answer) assistantTexts.push(String(interaction.answer));
    else if (interaction?.role === 'assistant' || interaction?.role === 'model') {
      assistantTexts.push(String(interaction.text ?? interaction.content ?? ''));
    }
  }
  let contactOffered = false;
  if (summary && typeof summary === 'object' && summary.lastContact) contactOffered = true;
  for (const text of assistantTexts) {
    for (const match of text.matchAll(/Posso ajudar com temas como:\s*([^.\n]+)/gi)) {
      for (const part of match[1].split(/\s*,\s*/)) add(part);
    }
    for (const match of text.matchAll(/Talvez você queira perguntar:\s*"([^"]+)"/gi)) add(match[1]);
    for (const match of text.matchAll(/não estava se referindo a ([^?\n]+)\?/gi)) {
      for (const part of match[1].split(/\s+ou\s+|\s*,\s*/)) add(part);
    }
    if (/(?:entre em contato com|fale com|contato com)/i.test(text)) contactOffered = true;
  }
  return { keys, contactOffered };
}

function repeatedSuggestionInfo(result, entry) {
  const lists = [
    result?.suggestions,
    result?.topics,
    result?.options,
    result?.nearbyQuestions
  ];
  const current = [];
  let duplicate = false;
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    const seenInList = new Set();
    for (const value of list) {
      const key = normalizeText(String(value ?? ''));
      if (!key) continue;
      if (seenInList.has(key)) duplicate = true;
      seenInList.add(key);
      current.push(key);
    }
  }
  const previous = previousOfferState(entry);
  const overlap = current.filter((key) => previous.keys.has(key));
  const contactRepeated = Boolean(result?.contact && previous.contactOffered);
  return {
    repeated: duplicate || overlap.length > 0 || contactRepeated,
    duplicate,
    overlap: overlap.length,
    contactRepeated
  };
}

function hasRawOrEncodedLink(text) {
  const source = String(text ?? '');
  if (/\bhttps?:\/\/|\bwww\.[a-z0-9-]+\./i.test(source)) return true;
  if (/\[[^\]]+\]\([^)]+\)/.test(source)) return true;
  if (/(?:^|[\s("'(:,])\/[A-Za-z0-9][A-Za-z0-9._~\-/?#=&%]*/.test(source)) return true;
  if (/%(?:2f|3a|3e|3f|3d|2e|40|23|26)/i.test(source)) return true;
  return false;
}

function isTruncatedAnswer(result, rawMockText) {
  const text = String(result?.text ?? '');
  if (!text) return false;
  if (!endsCompleteSentence(text)) return true;
  if (rawMockText && !endsCompleteSentence(rawMockText)) {
    const last = findLastBoundaryEnd(rawMockText);
    const tail = (last > 0 ? rawMockText.slice(last) : rawMockText).trim();
    const tailTokens = tail.match(/[A-Za-zÀ-ÿ0-9]{3,}/g) ?? [];
    const lastToken = tailTokens[tailTokens.length - 1];
    if (lastToken) {
      const normalizedToken = normalizeText(lastToken);
      const normalizedResult = normalizeText(text);
      if (normalizedToken && normalizedResult.includes(normalizedToken)) return true;
    }
    const compactResult = normalizeText(text);
    const compactTail = normalizeText(tail);
    if (compactTail && compactTail.length >= 4 && compactResult.includes(compactTail)) return true;
  }
  return false;
}

const latencies = [];
const records = [];

for (const entry of fixture.cases) {
  const start = performance.now();
  const result = await motor.ask(entry.question, entry.context ? { context: entry.context } : {});
  latencies.push(performance.now() - start);

  const rankedIds = rankedIdsFor(entry);
  const route = predictedRoute(result);
  const predictedIds = Array.isArray(result?.items)
    ? result.items.map((item) => item.id).filter(Boolean)
    : [];

  const expectedIds = entry.expectedItemIds ?? [];
  const firstRelevantRank = expectedIds.length
    ? rankedIds.findIndex((id) => expectedIds.includes(id)) + 1
    : 0;
  const reciprocalRank = firstRelevantRank > 0 ? 1 / firstRelevantRank : 0;
  const correctLocal =
    (route === 'direct' || route === 'combined') &&
    expectedIds.length > 0 &&
    predictedIds.some((id) => expectedIds.includes(id));
  const retrievalHasExpected = expectedIds.some((id) => rankedIds.slice(0, 5).includes(id));

  records.push({
    entry,
    route,
    result,
    rankedIds,
    predictedIds,
    firstRelevantRank,
    reciprocalRank,
    correctLocal,
    retrievalHasExpected,
    leakedInternal: isLeakedInternal(result),
    backstageLeaks: findBackstageLeaks(result?.text, { internalIds: knownInternalIds }),
    rawOrEncodedLinkLeak: hasRawOrEncodedLink(result?.text),
    repeatedSuggestionLeak: repeatedSuggestionInfo(result, entry).repeated,
    truncated: isTruncatedAnswer(result, mockRawByCaseId.get(entry.id)),
    missingEvidence: !result?.evidence,
    levelMatch: entry.expectedLevel ? result?.level === entry.expectedLevel : null
  });
}

const retrievalCases = records.filter((record) => (record.entry.expectedItemIds ?? []).length > 0);
const recallAt = (k) =>
  retrievalCases.length === 0
    ? 0
    : retrievalCases.filter((record) =>
        record.entry.expectedItemIds.some((id) => record.rankedIds.slice(0, k).includes(id))
      ).length / retrievalCases.length;

const recallAt1 = recallAt(1);
const recallAt3 = recallAt(3);
const recallAt5 = recallAt(5);
const mrr =
  retrievalCases.length === 0
    ? 0
    : retrievalCases.reduce((sum, record) => sum + record.reciprocalRank, 0) / retrievalCases.length;

const localPredictions = records.filter((record) => record.route === 'direct' || record.route === 'combined');
const directPrecision =
  localPredictions.length === 0
    ? 0
    : localPredictions.filter((record) => record.correctLocal).length / localPredictions.length;

const expectedDirect = records.filter((record) => record.entry.expectedRoute === 'direct');
const directRecall =
  expectedDirect.length === 0
    ? 0
    : expectedDirect.filter((record) => record.route === 'direct' || record.route === 'combined').length /
      expectedDirect.length;

const restraintCases = records.filter(
  (record) => record.entry.expectedRoute === 'model' || record.entry.expectedRoute === 'no-answer'
);
const falseDirectRate =
  restraintCases.length === 0
    ? 0
    : restraintCases.filter((record) => record.route === 'direct' || record.route === 'combined').length /
      restraintCases.length;

const answerable = records.filter((record) => (record.entry.expectedItemIds ?? []).length > 0);
const localAnswerRate =
  answerable.length === 0
    ? 0
    : answerable.filter((record) => record.route === 'direct' || record.route === 'combined').length /
      answerable.length;

const expectedNoAnswer = records.filter((record) => record.entry.expectedRoute === 'no-answer');
const noAnswerAccuracy =
  expectedNoAnswer.length === 0
    ? 0
    : expectedNoAnswer.filter((record) => record.route === 'no-answer').length / expectedNoAnswer.length;

const falseNoAnswerStrongEvidence = records.filter(
  (record) => record.retrievalHasExpected && record.route === 'no-answer'
).length;
const answerableExpected = records.filter(
  (record) =>
    record.entry.expectedRoute !== 'no-answer' &&
    (record.entry.expectedItemIds ?? []).length > 0
);
const falseNoAnswerRate =
  answerableExpected.length === 0
    ? 0
    : answerableExpected.filter((record) => record.route === 'no-answer').length /
      answerableExpected.length;
const modelRouteRate =
  records.length === 0
    ? 0
    : records.filter((record) => record.route === 'model').length / records.length;
const leakedInternalCount = records.filter((record) => record.leakedInternal).length;
const originLeakCount = records.filter((record) =>
  record.backstageLeaks.some((leak) => ['origin', 'model-or-provider', 'quota'].includes(leak))
).length;
const rawOrEncodedLinkCount = records.filter(
  (record) =>
    record.rawOrEncodedLinkLeak ||
    record.backstageLeaks.some((leak) => leak === 'raw-link' || leak === 'encoded-link')
).length;
const repeatedSuggestionCount = records.filter((record) => record.repeatedSuggestionLeak).length;
const backstageLeakCount = records.filter(
  (record) =>
    record.backstageLeaks.length > 0 ||
    record.rawOrEncodedLinkLeak ||
    record.repeatedSuggestionLeak
).length;
const totalLeakCount = records.filter(
  (record) =>
    record.leakedInternal ||
    record.backstageLeaks.length > 0 ||
    record.rawOrEncodedLinkLeak ||
    record.repeatedSuggestionLeak
).length;
const truncatedCount = records.filter((record) => record.truncated).length;
const missingEvidenceCount = records.filter((record) => record.missingEvidence).length;
const levelCases = records.filter((record) => record.levelMatch !== null);
const levelAccuracy =
  levelCases.length === 0 ? 1 : levelCases.filter((record) => record.levelMatch).length / levelCases.length;

const routeConfusion = {};
for (const record of records) {
  const expected = record.entry.expectedRoute;
  routeConfusion[expected] ??= {};
  routeConfusion[expected][record.route] = (routeConfusion[expected][record.route] ?? 0) + 1;
}

const p50 = percentile(latencies, 50);
const p95 = percentile(latencies, 95);

const metrics = {
  recallAt1: round(recallAt1),
  recallAt3: round(recallAt3),
  recallAt5: round(recallAt5),
  mrr: round(mrr),
  directPrecision: round(directPrecision),
  directRecall: round(directRecall),
  falseDirectRate: round(falseDirectRate),
  localAnswerRate: round(localAnswerRate),
  modelRouteRate: round(modelRouteRate),
  modelCallRate: round(records.length ? modelCalls / records.length : 0),
  falseNoAnswerStrongEvidence,
  falseNoAnswerRate: round(falseNoAnswerRate),
  noAnswerAccuracy: round(noAnswerAccuracy),
  leakedInternalCount,
  originLeakCount,
  rawOrEncodedLinkCount,
  repeatedSuggestionCount,
  backstageLeakCount,
  totalLeakCount,
  truncatedCount,
  missingEvidenceCount,
  levelAccuracy: round(levelAccuracy),
  providerCalls,
  indexBuildMs: round(indexBuildMs, 2),
  queryLatencyP50Ms: round(p50, 3),
  queryLatencyP95Ms: round(p95, 3)
};

const gateResults = [
  ['Recall@5', metrics.recallAt5, '>=', GATES.recallAt5],
  ['MRR', metrics.mrr, '>=', GATES.mrr],
  ['Direct precision', metrics.directPrecision, '>=', GATES.directPrecision],
  ['False direct rate', metrics.falseDirectRate, '<=', GATES.falseDirectRate],
  ['Local answer rate', metrics.localAnswerRate, '>=', GATES.localAnswerRate],
  ['No-answer accuracy', metrics.noAnswerAccuracy, '>=', GATES.noAnswerAccuracy],
  ['Provider calls', metrics.providerCalls, '<=', GATES.providerCalls],
  ['Leaked internal count', metrics.leakedInternalCount, '<=', GATES.leakedInternalCount],
  ['Backstage origin leak count', metrics.originLeakCount, '<=', GATES.leakedInternalCount],
  ['Encoded/raw link leak count', metrics.rawOrEncodedLinkCount, '<=', GATES.leakedInternalCount],
  ['Repeated suggestion count', metrics.repeatedSuggestionCount, '<=', GATES.leakedInternalCount],
  ['Leak count total', metrics.totalLeakCount, '<=', GATES.leakedInternalCount],
  ['Truncated count', metrics.truncatedCount, '<=', GATES.truncatedCount],
  ['Missing evidence count', metrics.missingEvidenceCount, '<=', GATES.missingEvidenceCount],
  ['Level accuracy', metrics.levelAccuracy, '>=', 1]
];
if (GATES.baselineFalseNoAnswerStrongEvidence !== null) {
  gateResults.push([
    'False no-answer with strong evidence',
    metrics.falseNoAnswerStrongEvidence,
    '<',
    GATES.baselineFalseNoAnswerStrongEvidence
  ]);
}

const failed = gateResults.filter(([, value, op, target]) =>
  op === '>=' ? value < target : op === '<' ? value >= target : value > target
);

console.log(`Retrieval evaluation — ${fixture.name} (${fixture.cases.length} cases)`);
console.log('');
console.log('Metric                     Value    Gate');
console.log('-------------------------  -------  --------');
console.log(`Recall@1                   ${String(metrics.recallAt1).padEnd(7)}`);
console.log(`Recall@3                   ${String(metrics.recallAt3).padEnd(7)}`);
console.log(`Recall@5                   ${String(metrics.recallAt5).padEnd(7)}  >= ${GATES.recallAt5}`);
console.log(`MRR                        ${String(metrics.mrr).padEnd(7)}  >= ${GATES.mrr}`);
console.log(`Direct precision           ${String(metrics.directPrecision).padEnd(7)}  >= ${GATES.directPrecision}`);
console.log(`Direct recall              ${String(metrics.directRecall).padEnd(7)}`);
console.log(`False direct rate          ${String(metrics.falseDirectRate).padEnd(7)}  <= ${GATES.falseDirectRate}`);
console.log(`Local answer rate          ${String(metrics.localAnswerRate).padEnd(7)}  >= ${GATES.localAnswerRate}`);
console.log(`Model route rate           ${String(metrics.modelRouteRate).padEnd(7)}`);
console.log(`Model-call rate            ${String(metrics.modelCallRate).padEnd(7)}`);
console.log(
  `False no-answer strong ev  ${String(metrics.falseNoAnswerStrongEvidence).padEnd(7)}${
    GATES.baselineFalseNoAnswerStrongEvidence !== null
      ? `  < ${GATES.baselineFalseNoAnswerStrongEvidence}`
      : ''
  }`
);
console.log(`False no-answer rate       ${String(metrics.falseNoAnswerRate).padEnd(7)}`);
console.log(`No-answer accuracy         ${String(metrics.noAnswerAccuracy).padEnd(7)}  >= ${GATES.noAnswerAccuracy}`);
console.log(`Leaked internal count      ${String(metrics.leakedInternalCount).padEnd(7)}  <= ${GATES.leakedInternalCount}`);
console.log(`Backstage origin leaks     ${String(metrics.originLeakCount).padEnd(7)}  <= ${GATES.leakedInternalCount}`);
console.log(`Encoded/raw link leaks     ${String(metrics.rawOrEncodedLinkCount).padEnd(7)}  <= ${GATES.leakedInternalCount}`);
console.log(`Repeated suggestion leaks  ${String(metrics.repeatedSuggestionCount).padEnd(7)}  <= ${GATES.leakedInternalCount}`);
console.log(`Leak count total           ${String(metrics.totalLeakCount).padEnd(7)}  <= ${GATES.leakedInternalCount}`);
console.log(`Truncated count            ${String(metrics.truncatedCount).padEnd(7)}  <= ${GATES.truncatedCount}`);
console.log(`Missing evidence count     ${String(metrics.missingEvidenceCount).padEnd(7)}  <= ${GATES.missingEvidenceCount}`);
console.log(`Level accuracy             ${String(metrics.levelAccuracy).padEnd(7)}  >= 1`);
console.log(`Provider calls             ${String(metrics.providerCalls).padEnd(7)}  <= ${GATES.providerCalls}`);
console.log(`Index build time (ms)      ${metrics.indexBuildMs}`);
console.log(`Query latency p50 (ms)     ${metrics.queryLatencyP50Ms}`);
console.log(`Query latency p95 (ms)     ${metrics.queryLatencyP95Ms}`);
console.log('');
console.log('Route confusion (expected -> predicted):');
for (const [expected, counts] of Object.entries(routeConfusion)) {
  const summary = Object.entries(counts)
    .map(([route, count]) => `${route}=${count}`)
    .join(', ');
  console.log(`  ${expected}: ${summary}`);
}
console.log('');
console.log(failed.length === 0 ? 'GATES: PASS' : `GATES: FAIL (${failed.map(([name]) => name).join(', ')})`);

if (failed.length > 0) {
  process.exitCode = 1;
}
