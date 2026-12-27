import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRagMotor,
  DIAGNOSTIC_REASON_CODES,
  normalizeRelationObject,
  buildExpressions
} from '../src/index.js';

function mockModel(responseText) {
  return {
    provider: 'openai',
    model: 'mock',
    apiKey: 'test-key',
    adapter: {
      async complete() {
        return { text: typeof responseText === 'function' ? responseText() : responseText };
      }
    }
  };
}

async function askDebug(config, question) {
  const motor = createRagMotor({
    ...config,
    retrieval: { debug: true, ...(config.retrieval ?? {}) }
  });
  return motor.ask(question);
}

test('rejection diagnostics distinguish no content, rejected candidate, and never-retrieved candidate without changing results', async () => {
  const emptyMotor = createRagMotor({ base: { qa: [] }, retrieval: { debug: true } });
  const noContent = await emptyMotor.ask('xyzabc inexistente');
  assert.equal(noContent.semResposta, true);
  assert.equal(noContent.diagnostics.reasonCode, 'NO_CANDIDATES');
  assert.deepEqual(noContent.diagnostics.topCandidateIds, []);
  assert.ok(noContent.diagnostics.query.unmatchedTokens.includes('xyzabc'));
  assert.ok(Array.isArray(noContent.diagnostics.query.tokens));
  assert.ok(Array.isArray(noContent.diagnostics.query.normalizedTokens));

  const rejectedMotor = createRagMotor({
    base: {
      qa: [{ id: 'connect', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }]
    },
    retrieval: { debug: true }
  });
  const rejected = await rejectedMotor.ask('conectar relatório');
  assert.equal(rejected.semResposta, true);
  assert.equal(rejected.diagnostics.reasonCode, 'LOW_QUERY_COVERAGE');
  assert.ok(rejected.diagnostics.topCandidateIds.includes('connect'));
  const reject = rejected.diagnostics.rejectedCandidates.find((entry) => entry.id === 'connect');
  assert.ok(reject);
  assert.equal(reject.reasonCode, 'LOW_QUERY_COVERAGE');
  assert.ok(reject.fieldScores);
  assert.ok(reject.strategyScores);
  assert.ok(Array.isArray(reject.matchedTerms));

  const neverMotor = createRagMotor({
    base: {
      qa: [{ id: 'connect', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }]
    },
    retrieval: { debug: true }
  });
  const never = await neverMotor.ask('cozinhar arroz integral');
  assert.equal(never.semResposta, true);
  assert.equal(never.diagnostics.reasonCode, 'NO_CANDIDATES');
  assert.deepEqual(never.diagnostics.topCandidateIds, []);
  assert.ok(never.diagnostics.query.unmatchedTokens.includes('cozinhar'));
  assert.equal(never.evidence.strength, 'none');

  const plain = await createRagMotor({
    base: { qa: [{ id: 'connect', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }] }
  }).ask('conectar relatório');
  const debug = await rejectedMotor.ask('conectar relatório');
  assert.equal(debug.text, plain.text);
  assert.equal(debug.source, plain.source);
  assert.equal(debug.semResposta, plain.semResposta);
  assert.equal(debug.evidence.strength, plain.evidence.strength);
  assert.equal(JSON.stringify(debug).includes('LOW_QUERY_COVERAGE'), true);
  assert.equal(debug.text.includes('LOW_QUERY_COVERAGE'), false);
  assert.equal(debug.text.includes('diagnostics'), false);
});

test('each granular reason code is produced by a real flow condition', async () => {
  const codes = new Set();

  const noCandidates = await askDebug({ base: { qa: [] } }, 'xyzabc');
  assert.equal(noCandidates.diagnostics.reasonCode, 'NO_CANDIDATES');
  codes.add(noCandidates.diagnostics.reasonCode);

  const lowCoverage = await askDebug(
    { base: { qa: [{ id: 'q', question: 'Como conectar a conta?', answer: 'Acesse.' }] } },
    'conectar relatório'
  );
  assert.equal(lowCoverage.diagnostics.reasonCode, 'LOW_QUERY_COVERAGE');
  codes.add(lowCoverage.diagnostics.reasonCode);

  const noDiscriminative = await askDebug(
    { base: { qa: [{ id: 'q', question: 'Qual o plano?', answer: 'O plano custa caro.' }] } },
    'meu plano hoje'
  );
  assert.equal(noDiscriminative.diagnostics.reasonCode, 'NO_DISCRIMINATIVE_TERM');
  codes.add(noDiscriminative.diagnostics.reasonCode);

  const weakFuzzy = await askDebug(
    { base: { qa: [{ id: 'q', question: 'Como conectar?', answer: 'Use o cadastro.' }] } },
    'como cadastrro'
  );
  assert.equal(weakFuzzy.diagnostics.reasonCode, 'WEAK_FUZZY_MATCH');
  codes.add(weakFuzzy.diagnostics.reasonCode);

  const margin = await askDebug(
    {
      base: {
        qa: [
          { id: 'a', question: 'Como redefinir a senha?', answer: 'A.' },
          { id: 'b', question: 'Como redefinir o PIN?', answer: 'B.' }
        ]
      }
    },
    'redefinir'
  );
  assert.equal(margin.diagnostics.reasonCode, 'MARGIN_NOT_MET');
  codes.add(margin.diagnostics.reasonCode);

  const ambiguous = await askDebug(
    {
      base: { qa: [{ question: 'O que é Ferramenta?', answer: 'Ferramenta é um recurso.' }] },
      terms: { product: ['Ferramenta', 'Ferramento'] }
    },
    'ferramenti'
  );
  assert.equal(ambiguous.diagnostics.reasonCode, 'AMBIGUOUS_CONCEPT');
  codes.add(ambiguous.diagnostics.reasonCode);

  const multipart = await askDebug(
    { base: { qa: [{ id: 'a', question: 'Como conectar a conta?', answer: 'A.' }] } },
    'Como conectar a conta e como excluir o histórico?'
  );
  assert.equal(multipart.diagnostics.reasonCode, 'MULTIPART_INCOMPLETE');
  codes.add(multipart.diagnostics.reasonCode);

  const bodyOnly = await askDebug(
    { base: { chunks: [{ id: 'c1', title: 'Documento', text: 'Abrir configuração painel recurso.' }] } },
    'recurso extra abrir painel configuração'
  );
  assert.equal(bodyOnly.diagnostics.reasonCode, 'BODY_ONLY_MATCH');
  codes.add(bodyOnly.diagnostics.reasonCode);

  const insufficient = await askDebug(
    {
      base: { qa: [{ id: 'q', question: 'Como conectar a conta?', answer: 'A.' }] },
      retrieval: { minEvidenceFloor: 1000 }
    },
    'conectar conta'
  );
  assert.equal(insufficient.diagnostics.reasonCode, 'INSUFFICIENT_EVIDENCE');
  codes.add(insufficient.diagnostics.reasonCode);

  const unsupported = await askDebug(
    {
      base: { qa: [{ id: 'q', question: 'Como conectar a conta?', answer: 'A.' }] },
      model: mockModel('SEM_RESPOSTA')
    },
    'pergunta sem relação'
  );
  assert.equal(unsupported.diagnostics.reasonCode, 'UNSUPPORTED_QUESTION');
  codes.add(unsupported.diagnostics.reasonCode);

  const composition = await askDebug(
    {
      base: {
        qa: [
          { id: 'a', question: 'Qual o prazo de retenção do histórico?', answer: 'O histórico é mantido por 5 anos.' },
          { id: 'b', question: 'Quando o histórico é apagado?', answer: 'O histórico é apagado após 30 dias.' }
        ]
      }
    },
    'Qual o prazo de retenção do histórico e quando o histórico é apagado?'
  );
  assert.equal(composition.diagnostics.reasonCode, 'COMPOSITION_FAILED');
  assert.equal(composition.diagnostics.composition.reasonCode, 'COMPOSITION_FAILED');
  codes.add(composition.diagnostics.reasonCode);

  const relation = await askDebug(
    {
      base: { qa: [{ id: 'cancel', question: 'Como cancelar o plano?', answer: 'A.' }] },
      relations: [{ term: 'suspender', canonical: 'cancelar', type: 'related', confidence: 0.8 }]
    },
    'como suspender o plano'
  );
  assert.equal(relation.diagnostics.reasonCode, 'RELATION_NOT_DIRECT');
  codes.add(relation.diagnostics.reasonCode);

  const answerOnly = await askDebug(
    {
      base: {
        qa: [{ id: 'q', question: 'Como conectar a conta?', answer: 'Use o painel de configurações.' }]
      }
    },
    'configurações painel'
  );
  assert.equal(answerOnly.diagnostics.reasonCode, 'ANSWER_ONLY_MATCH');
  codes.add(answerOnly.diagnostics.reasonCode);

  const gate = await askDebug(
    {
      base: { qa: [{ id: 'q', question: 'Como conectar a conta?', answer: 'A.' }] },
      model: mockModel('Você atingiu a cota do provedor de modelo.')
    },
    'pergunta sem relação'
  );
  assert.equal(gate.semResposta, true);
  assert.equal(gate.diagnostics.reasonCode, 'OUTPUT_GATE_REJECTED');
  codes.add(gate.diagnostics.reasonCode);

  for (const code of Object.values(DIAGNOSTIC_REASON_CODES)) {
    assert.ok(codes.has(code), `missing real case for ${code}`);
  }
});

test('typed direct relations sustain direct answers while retrieval-only relations never do', async () => {
  const directBase = {
    qa: [
      { id: 'pay', question: 'Como pagar uma guia?', answer: 'Abra Financeiro e pague a guia.' },
      { id: 'cancel', question: 'Como cancelar o plano?', answer: 'Abra Assinatura e cancele o plano.' },
      { id: 'two-factor', question: 'Como ativar 2FA?', answer: 'Abra Segurança e ative 2FA.' },
      { id: 'security', question: 'Como melhorar a segurança?', answer: 'Ative dois fatores.' }
    ]
  };
  const directMotor = createRagMotor({
    base: directBase,
    relations: [
      { term: 'resgatar', canonical: 'pagar', type: 'equivalent', confidence: 0.94 },
      { term: 'cancelamento', canonical: 'cancelar', type: 'morphological', confidence: 0.92 },
      { term: 'mfa', canonical: '2fa', type: 'abbreviation', confidence: 0.95 },
      { term: 'securanca', canonical: 'seguranca', type: 'spelling_variant', confidence: 0.9 }
    ]
  });
  const equivalent = await directMotor.ask('como resgatar uma guia?');
  assert.equal(equivalent.source, 'direct');
  assert.equal(equivalent.items[0].id, 'pay');
  const morphological = await directMotor.ask('como cancelamento do plano?');
  assert.equal(morphological.source, 'direct');
  assert.equal(morphological.items[0].id, 'cancel');
  const abbreviation = await directMotor.ask('como ativar mfa?');
  assert.equal(abbreviation.source, 'direct');
  assert.equal(abbreviation.items[0].id, 'two-factor');
  const spelling = await directMotor.ask('como melhorar a securanca?');
  assert.equal(spelling.source, 'direct');
  assert.equal(spelling.items[0].id, 'security');

  for (const type of ['related', 'broader', 'narrower', 'opposite']) {
    const relationMotor = createRagMotor({
      base: {
        qa: [{ id: 'cancel', question: 'Como cancelar o plano?', answer: 'Abra Assinatura e cancele o plano.' }]
      },
      relations: [{ term: 'postergar', canonical: 'cancelar', type, confidence: 0.9 }],
      retrieval: { debug: true }
    });
    const result = await relationMotor.ask('como postergar o plano?');
    assert.notEqual(result.source, 'direct', `${type} must not authorize direct answer alone`);
    assert.equal(result.items, undefined);
    assert.ok(result.diagnostics.topCandidateIds.includes('cancel'));
    const top = result.diagnostics.topCandidates.find((candidate) => candidate.id === 'cancel');
    assert.ok(top);
    const relationMatch = top.matchedTerms.find((term) => term.term === 'cancelar');
    assert.equal(relationMatch.relationType, type);
    assert.equal(relationMatch.directAuthorized, false);
    if (type !== 'opposite') {
      assert.ok(result.diagnostics.rejectedCandidates.some((entry) => entry.reasonCode === 'RELATION_NOT_DIRECT'));
    }
  }
});

test('typed item aliases and untyped legacy entries keep working with documented defaults', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'pause',
          question: 'Como pausar a renovação automática?',
          aliases: [{ text: 'Como suspender a renovação?', type: 'equivalent', confidence: 0.92 }],
          answer: 'Abra Assinatura e pause a renovação.'
        },
        {
          id: 'renew',
          question: 'Como renovar o convênio anual?',
          aliases: [{ text: 'Como adiar a matrícula?', type: 'related', confidence: 0.8 }],
          answer: 'Abra Convênios e renove.'
        },
        {
          id: 'legacy',
          question: 'Como conectar a conta?',
          aliases: ['Como vincular a conta?'],
          answer: 'Acesse Configurações e conecte.'
        }
      ],
      terms: { product: ['AideHandle'], synonyms: { AideHandle: ['ajuda'] } }
    }
  });
  const aliasEquivalent = await motor.ask('Quero suspender minha renovação');
  assert.equal(aliasEquivalent.source, 'direct');
  assert.equal(aliasEquivalent.items[0].id, 'pause');

  const relatedAlias = await motor.ask('Como adiar a matrícula?');
  assert.notEqual(relatedAlias.source, 'direct');
  assert.equal(relatedAlias.semResposta, true);

  const legacyAlias = await motor.ask('como vincular a conta?');
  assert.equal(legacyAlias.source, 'direct');
  assert.equal(legacyAlias.items[0].id, 'legacy');

  const legacyString = normalizeRelationObject('ajuda');
  assert.equal(legacyString.relationType, 'equivalent');
  assert.equal(legacyString.confidence, 1);
  assert.equal(legacyString.directAuthorized, true);
});

test('compound expressions are indexed and queried as units instead of loose tokens alone', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'target',
          question: 'Como cancelar uma guia?',
          keywords: ['guia'],
          answer: 'Para dar baixa na guia, abra Financeiro e clique em Dar baixa.'
        },
        {
          id: 'distractor',
          question: 'Como dar acesso para baixa renda?',
          keywords: ['auxilio', 'baixa renda'],
          answer: 'Solicite o auxílio no setor financeiro.'
        },
        {
          id: 'access',
          question: 'Não consigo acessar minha conta',
          answer: 'Na tela de login, clique em Esqueci minha senha.'
        },
        {
          id: 'late',
          question: 'O que acontece se eu deixar de pagar a guia?',
          answer: 'A guia entra em atraso após o vencimento.'
        }
      ]
    },
    expressions: ['dar baixa', 'não consigo acessar', 'deixar de pagar'],
    retrieval: { debug: true }
  });

  const unit = await motor.ask('como dar baixa na guia?');
  assert.equal(unit.source, 'direct');
  assert.equal(unit.items[0].id, 'target');
  assert.ok(unit.diagnostics.query.compoundExpressions.some((entry) => entry.text === 'dar baixa'));
  const topUnit = unit.diagnostics.topCandidates.find((candidate) => candidate.id === 'target');
  assert.ok(topUnit.matchedTerms.some((term) => term.expression));
  assert.ok(topUnit.expressions.some((entry) => entry.text === 'dar baixa'));
  assert.equal(unit.diagnostics.topCandidateIds[0], 'target');
  assert.equal(unit.items.some((item) => item.id === 'distractor'), false);

  const access = await motor.ask('Estou com problema, não consigo acessar a conta');
  assert.equal(access.source, 'direct');
  assert.equal(access.items[0].id, 'access');
  assert.ok(access.diagnostics.query.compoundExpressions.some((entry) => entry.text === 'não consigo acessar'));

  const late = await motor.ask('O que fazer se eu deixar de pagar a guia?');
  assert.equal(late.source, 'direct');
  assert.equal(late.items[0].id, 'late');
  assert.ok(late.diagnostics.query.compoundExpressions.some((entry) => entry.text === 'deixar de pagar'));

  const auto = buildExpressions({
    base: { qa: [{ id: 'x', question: 'Onde baixo a segunda via?', keywords: ['segunda via'], answer: 'Acesse Finanças.' }] }
  });
  assert.ok(auto.list.some((entry) => entry.normalized === 'segunda via'));
});

test('diagnostics expose expansion, part coverage, field/strategy scores, and local evidence safely', async () => {
  const typo = await askDebug(
    { base: { qa: [{ id: 'q', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }] } },
    'como conetar a conta'
  );
  assert.equal(typo.source, 'direct');
  assert.ok(typo.diagnostics.query.expansionsUsed.length > 0);
  assert.ok(typo.diagnostics.query.expansionDetails.length > 0);
  assert.ok(typo.diagnostics.localAnswerEvidence);
  assert.ok(typo.diagnostics.localAnswerEvidence.evidence);
  assert.ok(typo.diagnostics.topCandidates[0].fieldScores);
  assert.ok(typo.diagnostics.topCandidates[0].strategyScores);

  const combined = await askDebug(
    {
      base: {
        qa: [
          { id: 'a', question: 'Como conectar a conta?', answer: 'Acesse Configurações e conecte.' },
          { id: 'b', question: 'Como cancelar o plano?', answer: 'Abra Assinatura e cancele.' }
        ]
      }
    },
    'Como conectar a conta e como cancelar o plano?'
  );
  assert.equal(combined.match, 'combined');
  assert.equal(combined.diagnostics.questionParts.length, 2);
  assert.ok(combined.diagnostics.questionParts.every((part) => part.coverage >= 0.5));
  assert.equal(combined.diagnostics.localAnswerEvidence.selectedItemIds.length, 2);
  assert.equal(combined.diagnostics.localAnswerEvidence.selectedCandidates.length, 2);

  const debugDiagnostics = JSON.stringify(combined.diagnostics);
  assert.equal(debugDiagnostics.includes(combined.text), false);
  const clean = await createRagMotor({
    base: {
      qa: [
        {
          id: 'clean',
          question: 'Como conectar?',
          answer: 'Segundo a base, acesse Configurações.',
          topic: 'conexão'
        }
      ]
    },
    retrieval: { debug: true }
  }).ask('Como conectar?');
  assert.equal(clean.source, 'direct');
  assert.doesNotMatch(clean.text, /base|diagnostics/i);
  assert.equal(JSON.stringify(clean.diagnostics).includes('Acesse Configurações'), false);
});
