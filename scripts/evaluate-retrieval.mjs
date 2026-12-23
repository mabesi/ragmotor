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
  tokenize
} from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.resolve(__dirname, '../tests/fixtures/retrieval-cases.json');
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

const GATES = {
  recallAt5: 0.95,
  mrr: 0.85,
  directPrecision: 0.95,
  falseDirectRate: 0.02,
  localAnswerRate: 0.7,
  noAnswerAccuracy: 0.9,
  providerCalls: 0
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

const mockModelAdapter = {
  async complete({ messages }) {
    modelCalls += 1;
    const question = messages?.[messages.length - 1]?.content ?? '';
    const entry = caseByQuestion.get(question);
    if (entry?.expectedRoute === 'model') {
      return { text: `Mock model answer for ${entry.id}.` };
    }
    return { text: 'SEM_RESPOSTA' };
  }
};

const indexStart = performance.now();
const motor = createRagMotor({
  base: fixture.base,
  terms: fixture.terms,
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

  records.push({
    entry,
    route,
    rankedIds,
    predictedIds,
    firstRelevantRank,
    reciprocalRank,
    correctLocal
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
  modelCallRate: round(records.length ? modelCalls / records.length : 0),
  noAnswerAccuracy: round(noAnswerAccuracy),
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
  ['Provider calls', metrics.providerCalls, '<=', GATES.providerCalls]
];

const failed = gateResults.filter(([, value, op, target]) =>
  op === '>=' ? value < target : value > target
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
console.log(`Model-call rate            ${String(metrics.modelCallRate).padEnd(7)}`);
console.log(`No-answer accuracy         ${String(metrics.noAnswerAccuracy).padEnd(7)}  >= ${GATES.noAnswerAccuracy}`);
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
