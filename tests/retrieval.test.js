import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRagMotor,
  stemPortuguese,
  prepareBase,
  buildLexicon,
  analyzeQuery,
  searchBase,
  buildProtectedTermSet
} from '../src/index.js';

function candidateKinds(result) {
  return result.diagnostics?.matchedTermKinds ?? [];
}

test('Portuguese stemmer collapses documented families and keeps near misses apart', () => {
  assert.equal(stemPortuguese('cancelar'), stemPortuguese('cancelamento'));
  assert.equal(stemPortuguese('cancelar'), stemPortuguese('cancelado'));
  assert.equal(stemPortuguese('cancelar'), stemPortuguese('cancelada'));
  assert.equal(stemPortuguese('conectar'), stemPortuguese('conectado'));
  assert.equal(stemPortuguese('conectar'), stemPortuguese('conexão'));
  assert.equal(stemPortuguese('exportar'), stemPortuguese('exportação'));
  assert.equal(stemPortuguese('exportar'), stemPortuguese('exportado'));
  assert.equal(stemPortuguese('configurar'), stemPortuguese('configuração'));
  assert.equal(stemPortuguese('rastrear'), stemPortuguese('rastreamento'));
  assert.equal(stemPortuguese('atender'), stemPortuguese('atendimento'));
  assert.equal(stemPortuguese('assinar'), stemPortuguese('assinatura'));

  assert.notEqual(stemPortuguese('plano'), stemPortuguese('planta'));
  assert.notEqual(stemPortuguese('conceito'), stemPortuguese('conectar'));
  assert.notEqual(stemPortuguese('exposto'), stemPortuguese('exportar'));
});

test('stemmer protects product terms, short tokens, and tokens with digits', () => {
  const protectedTerms = new Set(['cancelamento', 'orbitdesk']);
  assert.equal(stemPortuguese('cancelamento', protectedTerms), 'cancelamento');
  assert.equal(stemPortuguese('OrbitDesk', protectedTerms), 'orbitdesk');
  assert.equal(stemPortuguese('casa'), 'casa');
  assert.equal(stemPortuguese('2fa'), '2fa');
  assert.equal(stemPortuguese('token123'), 'token123');
  assert.equal(stemPortuguese('planos'), 'plano');
});

test('IDF makes a rare discriminative term outrank repeated common terms', () => {
  const base = prepareBase({
    qa: [
      { id: 'common-1', question: 'Como acessar a conta?', answer: 'Acesse a conta.' },
      { id: 'common-2', question: 'Como alterar a conta?', answer: 'Altere a conta.' },
      { id: 'common-3', question: 'Como fechar a conta?', answer: 'Feche a conta.' },
      { id: 'rare', question: 'Como configurar o OrbitDesk?', answer: 'Abra Integrações.' }
    ]
  });
  const lexicon = buildLexicon({});
  const analyzed = analyzeQuery('OrbitDesk conta', lexicon);
  const candidates = searchBase({
    query: 'OrbitDesk conta',
    queryTokens: analyzed.tokens,
    queryNorm: analyzed.normalized,
    queryTerms: analyzed.terms,
    base
  });
  assert.equal(candidates[0].item.id, 'rare');
});

test('field weights make question/alias/keyword match outrank answer-only match', () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'question-match', question: 'Como configurar o painel?', answer: 'Resposta generica.' },
        { id: 'answer-match', question: 'Como fazer algo?', answer: 'Para configurar o painel use a tela inicial.' }
      ]
    },
    retrieval: { debug: true }
  });
  return motor.ask('configurar painel').then((result) => {
    assert.equal(result.source, 'direct');
    assert.equal(result.items[0].id, 'question-match');
    assert.equal(result.diagnostics.topCandidateIds[0], 'question-match');
  });
});

test('exact alias answers directly without calling the model', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'alias-item',
          question: 'Pergunta original?',
          aliases: ['Como fazer algo?'],
          answer: 'Resposta por alias.'
        }
      ]
    },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      adapter: {
        async complete() {
          modelCalled = true;
          return { text: 'nao deveria chamar' };
        }
      }
    }
  });
  const result = await motor.ask('Como fazer algo?');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'qa');
  assert.equal(result.text, 'Resposta por alias.');
  assert.equal(modelCalled, false);
});

test('keywords help retrieval without becoming answer text', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'keyword-item',
          question: 'Como resolver o problema?',
          keywords: ['faturamento'],
          answer: 'Resposta correta.'
        }
      ]
    }
  });
  const result = await motor.ask('faturamento');
  assert.equal(result.source, 'direct');
  assert.equal(result.text, 'Resposta correta.');
  assert.doesNotMatch(result.text, /faturamento/i);
});

test('fuzzy expansion only runs when exact, stem, or synonym lookup misses', async () => {
  const motor = createRagMotor({
    base: {
      qa: [{ id: 'calibrate', question: 'Como calibrar o equipamento?', answer: 'Use o botao Calibrar.' }]
    },
    retrieval: { debug: true }
  });

  const exact = await motor.ask('calibrar equipamento');
  assert.equal(exact.source, 'direct');
  assert.ok(!candidateKinds(exact).includes('fuzzy'));

  const typo = await motor.ask('calibrarr equipamento');
  assert.equal(typo.source, 'direct');
  assert.ok(candidateKinds(typo).includes('fuzzy'));
});

test('margin rule prevents a direct answer when a near-duplicate competes', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'password', question: 'Como redefinir a senha de acesso?', answer: 'Resposta A.' },
        { id: 'pin', question: 'Como redefinir o PIN do cartão?', answer: 'Resposta B.' }
      ]
    },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      adapter: {
        async complete() {
          modelCalled = true;
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });
  const result = await motor.ask('redefinir');
  assert.equal(modelCalled, true);
  assert.equal(result.source, 'model');
  assert.notEqual(result.source, 'direct');
});

test('duplicate same-answer items do not block a direct answer', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'dup-1', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' },
        { id: 'dup-2', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }
      ]
    }
  });
  const result = await motor.ask('conectar conta');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'qa');
  assert.equal(result.text, 'Acesse Configurações.');
});

test('context breaks a tie but cannot create direct eligibility alone', async () => {
  const motor = createRagMotor({
    base: {
      chunks: [
        { title: 'Senha', theme: 'senha', text: 'Para alterar a senha, acesse Perfil e clique em Senha.' },
        { title: 'Endereço', theme: 'endereço', text: 'Para alterar o endereço, acesse Perfil e clique em Endereço.' }
      ]
    }
  });
  const tied = await motor.ask('como alterar', {
    context: { interactions: [{ question: 'como trocar senha?', answer: '' }] }
  });
  assert.equal(tied.source, 'direct');
  assert.match(tied.text, /alterar a senha/i);

  let modelCalled = false;
  const withModel = createRagMotor({
    base: {
      qa: [{ id: 'connect', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }]
    },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      adapter: {
        async complete() {
          modelCalled = true;
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });
  const noEvidence = await withModel.ask('procedimento interno', {
    context: { interactions: [{ question: 'conectar conta', answer: '' }] }
  });
  assert.equal(modelCalled, true);
  assert.equal(noEvidence.source, 'model');
  assert.notEqual(noEvidence.source, 'direct');
});

test('combined answer uses weighted coverage and every pick contributes', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'delivery', question: 'Qual o prazo de entrega?', answer: 'O prazo é de 5 dias.', topic: 'entrega' },
        { id: 'payment', question: 'Quais as formas de pagamento?', answer: 'Aceitamos Pix e boleto.', topic: 'pagamento' },
        { id: 'sky', question: 'Qual a cor do céu?', answer: 'Azul.', topic: 'céu' }
      ]
    }
  });
  const result = await motor.ask('prazo de entrega e formas de pagamento');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'combined');
  assert.deepEqual(result.items.map((item) => item.id).sort(), ['delivery', 'payment']);
  assert.match(result.text, /entrega:/);
  assert.match(result.text, /pagamento:/);
});

test('unrelated items are not stitched into a combined answer', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'delivery', question: 'Qual o prazo de entrega?', answer: 'O prazo é de 5 dias.' },
        { id: 'payment', question: 'Quais as formas de pagamento?', answer: 'Aceitamos Pix e boleto.' }
      ]
    },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      adapter: {
        async complete() {
          modelCalled = true;
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });
  const result = await motor.ask('prazo pagamento');
  assert.equal(modelCalled, true);
  assert.equal(result.source, 'model');
  assert.notEqual(result.match, 'combined');
});

test('updateBase swaps content, links, topics, and stats; failed preparation keeps previous snapshot', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'old',
          question: 'Como conectar a conta?',
          answer: 'Resposta antiga.',
          topic: 'antigo',
          links: [{ name: 'Antigo', address: '/antigo' }]
        }
      ]
    }
  });
  const oldResult = await motor.ask('como conectar a conta');
  assert.equal(oldResult.text, 'Resposta antiga.');
  assert.deepEqual(oldResult.links, [{ name: 'Antigo', address: '/antigo' }]);
  assert.deepEqual(motor.getTopics(), ['antigo']);

  const stats = motor.updateBase({
    qa: [
      {
        id: 'new',
        question: 'Como cancelar o plano?',
        aliases: ['Cancelar plano'],
        answer: 'Resposta nova.',
        topic: 'novo',
        links: [{ name: 'Novo', address: '/novo' }]
      }
    ]
  });
  assert.equal(stats.qaCount, 1);
  assert.equal(stats.chunkCount, 0);
  assert.equal(stats.indexedRecordCount, 1);
  assert.equal(stats.aliasCount, 1);
  assert.ok(stats.vocabularySize > 0);
  assert.deepEqual(motor.getTopics(), ['novo']);

  const newResult = await motor.ask('como cancelar o plano');
  assert.equal(newResult.text, 'Resposta nova.');
  assert.deepEqual(newResult.links, [{ name: 'Novo', address: '/novo' }]);

  const oldAgain = await motor.ask('como conectar a conta');
  assert.equal(oldAgain.semResposta, true);

  const brokenBase = {
    qa: [
      {
        get question() {
          throw new Error('broken base preparation');
        }
      }
    ]
  };
  assert.throws(() => motor.updateBase(brokenBase), /broken base preparation/);
  assert.deepEqual(motor.getTopics(), ['novo']);
  const stillNew = await motor.ask('como cancelar o plano');
  assert.equal(stillNew.text, 'Resposta nova.');
});

test('invalid retrieval configuration throws a TypeError at construction', () => {
  const invalidConfigs = [
    'invalid',
    [],
    { directWeightedCoverage: 2 },
    { directWeightedCoverage: Number.NaN },
    { directMarginRatio: 0.5 },
    { directMarginDelta: -1 },
    { chunkWeightedCoverage: 1.2 },
    { combinedWeightedCoverage: -0.1 },
    { maxCandidates: 0 },
    { maxCandidates: 1.5 },
    { debug: 'yes' },
    { minEvidenceFloor: -0.1 },
    { evidenceMinCoverage: 2 },
    { maxEvidenceChars: 100 }
  ];
  for (const retrieval of invalidConfigs) {
    assert.throws(() => createRagMotor({ base: {}, retrieval }), TypeError);
  }
});

test('diagnostics are absent by default and present only with debug true', async () => {
  const base = {
    qa: [{ id: 'connect', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }]
  };
  const defaultMotor = createRagMotor({ base });
  const defaultResult = await defaultMotor.ask('como conectar a conta');
  assert.equal(defaultResult.diagnostics, undefined);

  const debugMotor = createRagMotor({
    base,
    retrieval: { debug: true },
    model: { provider: 'openai', model: 'mock', apiKey: 'secret-key-xyz', adapter: { async complete() { return { text: 'x' }; } } }
  });
  const debugResult = await debugMotor.ask('como conectar a conta');
  assert.ok(debugResult.diagnostics);
  assert.equal(debugResult.diagnostics.route, 'direct');
  assert.ok(debugResult.diagnostics.topCandidateIds.includes('connect'));
  assert.ok(Array.isArray(debugResult.diagnostics.topCandidates));
  assert.ok(Array.isArray(debugResult.diagnostics.matchedTermKinds));
  const serialized = JSON.stringify(debugResult.diagnostics);
  assert.ok(!serialized.includes('secret-key-xyz'));
  assert.ok(!serialized.includes('Acesse Configurações.'));
});

test('model evidence is capped, de-duplicated, and ordered by rank', async () => {
  const captured = [];
  const base = {
    qa: [
      { id: 'qa-a', question: 'Como redefinir a senha?', answer: 'Resposta unica A.' },
      { id: 'qa-b', question: 'Como redefinir o PIN?', answer: 'Resposta unica B.' },
      { id: 'qa-c', question: 'Como redefinir o acesso?', answer: 'Resposta unica A.' },
      { id: 'qa-d', question: 'Como redefinir a conta?', answer: 'Resposta unica D.' }
    ]
  };
  const motor = createRagMotor({
    base,
    retrieval: { maxCandidates: 2, debug: true },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      adapter: {
        async complete(request) {
          captured.push(request);
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });
  const result = await motor.ask('redefinir');
  assert.equal(result.source, 'model');
  assert.equal(captured.length, 1);
  const system = captured[0].system;
  const evidenceMatches = system.match(/\[qa:[^\]]+\]/g) ?? [];
  assert.ok(evidenceMatches.length >= 1 && evidenceMatches.length <= 2);
  assert.equal(new Set(evidenceMatches).size, evidenceMatches.length);
  const answerCount = (system.match(/Resposta unica A\./g) ?? []).length;
  assert.ok(answerCount <= 1);

  const longCaptured = [];
  const longMotor = createRagMotor({
    base: {
      qa: [
        { id: 'long-a', question: 'Como redefinir a senha?', answer: `${'A'.repeat(400)}FIM_UNICO` },
        { id: 'long-b', question: 'Como redefinir o PIN?', answer: 'Resposta B.' }
      ]
    },
    retrieval: { maxCandidates: 1, maxEvidenceChars: 200 },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      adapter: {
        async complete(request) {
          longCaptured.push(request);
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });
  await longMotor.ask('redefinir');
  assert.equal(longCaptured.length, 1);
  assert.ok(!longCaptured[0].system.includes('FIM_UNICO'));
});

test('no-answer cases do not become direct answers because of common words', async () => {
  const motor = createRagMotor({
    base: {
      qa: [{ id: 'connect', question: 'Como conectar a conta?', answer: 'Acesse Configurações.' }]
    }
  });
  const result = await motor.ask('como qual onde quando');
  assert.equal(result.semResposta, true);
  assert.equal(result.source, 'none');
});

test('aliases and keywords are normalized, capped, and inherited by chunks', async () => {
  const aliases = ['A', 'a ', 42, null, '', ...Array.from({ length: 25 }, (_, index) => `Alias ${index}`)];
  const keywords = ['k1', 'K1', ' ', ...Array.from({ length: 40 }, (_, index) => `kw${index}`)];
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'q1', question: 'Como conectar?', answer: 'Resposta.', aliases, keywords },
        { id: 'q2', question: 'Como testar?', answer: 'Resposta 2.', aliases: 'not-array', keywords: null }
      ],
      documents: [
        {
          title: 'Documento',
          aliases: ['Alias do documento'],
          keywords: ['palavra chave'],
          text: '# Um\nAbrir configuração.\n\n# Dois\nFechar sessão.'
        },
        {
          title: 'Documento pre',
          aliases: ['Alias ignorado do documento'],
          keywords: ['kw ignorada do documento'],
          chunks: [
            {
              id: 'pre-chunk',
              title: 'Trecho pre',
              aliases: ['Alias do trecho'],
              keywords: ['kw do trecho'],
              text: 'Texto do trecho pre fatiado.'
            }
          ]
        }
      ]
    }
  });
  const stats = motor.getStats();
  assert.equal(stats.aliasCount, 20 + 2 + 1);
  assert.equal(stats.keywordCount, 30 + 2 + 1);

  const inherited = await motor.ask('Alias do documento abrir configuração');
  assert.equal(inherited.source, 'direct');
  assert.equal(inherited.match, 'chunk');
  assert.match(inherited.text, /Abrir configuração/);

  const overridden = await motor.ask('Alias ignorado do documento');
  assert.equal(overridden.semResposta, true);
});
