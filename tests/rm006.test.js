import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor, sanitizeText } from '../src/index.js';

const base = {
  qa: [
    {
      id: 'faq-19',
      question: 'Como conectar a conta?',
      aliases: ['Como vincular a conta?'],
      keywords: ['conexão', 'chave'],
      answer: 'Acesse Configurações e clique em Conectar conta.',
      topic: 'conexão'
    },
    {
      id: 'faq-price',
      question: 'Quanto custa o plano?',
      answer: 'O plano custa R$ 50 por mês.',
      topic: 'preço'
    },
    {
      id: 'faq-oauth',
      question: 'Como configurar OAuth na API?',
      keywords: ['oauth', 'api', 'escopos'],
      answer: 'Use OAuth 2.0 com escopos de leitura e escrita.',
      topic: 'autenticação'
    }
  ]
};

function mockModel(responseText, calls = []) {
  return {
    provider: 'openai',
    model: 'mock',
    apiKey: 'test-key',
    adapter: {
      async complete(request) {
        calls.push(request);
        return { text: typeof responseText === 'function' ? responseText(request) : responseText };
      }
    }
  };
}

test('every ask result includes the official evidence signal with expected fields', async () => {
  const directMotor = createRagMotor({ base });
  const direct = await directMotor.ask('como conectar a conta?');
  assert.ok(direct.evidence);
  assert.equal(direct.evidence.hasEvidence, true);
  assert.equal(direct.evidence.strength, 'strong');
  assert.ok(Number.isInteger(direct.evidence.candidateCount));
  assert.ok(typeof direct.evidence.weightedCoverage === 'number');

  const noAnswer = await directMotor.ask('Qual a cor do céu?');
  assert.ok(noAnswer.evidence);
  assert.equal(typeof noAnswer.evidence.hasEvidence, 'boolean');
  assert.ok(['none', 'weak', 'strong'].includes(noAnswer.evidence.strength));
  assert.ok(typeof noAnswer.evidence.candidateCount === 'number');

  const modelMotor = createRagMotor({ base, model: mockModel('Resposta do modelo.') });
  const modeled = await modelMotor.ask('Explique outro detalhe sem palavras da base.');
  assert.ok(modeled.evidence);
  assert.ok(['none', 'weak', 'strong'].includes(modeled.evidence.strength));

  const errorMotor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: '',
      fetch: async () => {
        throw new Error('should not be called');
      }
    }
  });
  const failed = await errorMotor.ask('como conectar a conta diferente');
  assert.equal(failed.ok, false);
  assert.ok(failed.evidence);
  assert.ok(['none', 'weak', 'strong'].includes(failed.evidence.strength));
});

test('generic product words alone do not create strong evidence for an off-topic question', async () => {
  const motor = createRagMotor({ base });
  const result = await motor.ask('Qual o preço de uma banana no mercado?');
  assert.equal(result.semResposta, true);
  assert.ok(result.evidence);
  assert.notEqual(result.evidence.strength, 'strong');
  assert.equal(result.evidence.hasEvidence, false);
});

test('clean output strips internal identifiers, title prefixes, and base meta phrases', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'faq-19',
          question: 'Como conectar?',
          answer: '[qa:faq-19] Acesse Configurações e clique em Conectar.',
          topic: 'conexão'
        }
      ],
      documents: [
        {
          title: 'Boleto',
          text: '# Segunda via\nPara emitir a segunda via do boleto, acesse Meus Pagamentos.'
        }
      ]
    },
    model: mockModel(
      'According to the base, abra as configurações. O item qa:faq-19 e o título Boleto: devem sumir. A base diz que clique em Salvar.'
    )
  });

  const direct = await motor.ask('Como conectar?');
  assert.equal(direct.source, 'direct');
  assert.doesNotMatch(direct.text, /qa:faq-19/);
  assert.match(direct.text, /Acesse Configurações/);

  const modelResult = await motor.ask('Explique como ajustar preferências avançadas sem termos da base.');
  assert.equal(modelResult.source, 'model');
  assert.doesNotMatch(modelResult.text, /qa:faq-19/);
  assert.doesNotMatch(modelResult.text, /According to the base/i);
  assert.doesNotMatch(modelResult.text, /A base diz que/i);
  assert.doesNotMatch(modelResult.text, /Boleto:/);
  assert.match(modelResult.text, /[.!?]$/);
});

test('cleaning that removes the whole answer returns a proper no-answer result', async () => {
  const motor = createRagMotor({
    base: {
      qa: [{ id: 'faq-secret', question: 'Pergunta?', answer: 'qa:faq-secret' }]
    }
  });
  const result = await motor.ask('Pergunta?');
  assert.equal(result.semResposta, true);
  assert.doesNotMatch(result.text, /qa:faq-secret/);
  assert.ok(result.evidence);
});

test('combined answers only include items that answer the clearly asked parts', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'delivery', question: 'Qual o prazo de entrega?', answer: 'O prazo é de 5 dias.', topic: 'entrega' },
        { id: 'payment', question: 'Quais as formas de pagamento?', answer: 'Aceitamos Pix e boleto.', topic: 'pagamento' },
        { id: 'contact', question: 'Quais as formas de contato?', answer: 'Fale pelo chat.', topic: 'contato' },
        { id: 'weather', question: 'Qual a previsão do tempo?', answer: 'Ensolarado.', topic: 'tempo' }
      ]
    }
  });
  const result = await motor.ask('prazo de entrega e formas de pagamento');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'combined');
  assert.deepEqual(result.items.map((item) => item.id).sort(), ['delivery', 'payment']);
  assert.doesNotMatch(result.text, /contato:/i);
  assert.doesNotMatch(result.text, /tempo:/i);
});

test('a multi-part question with only one answerable part is not stitched into combined', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base,
    model: {
      ...mockModel('Resposta do modelo.'),
      adapter: {
        async complete() {
          modelCalled = true;
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });
  const result = await motor.ask('Como conectar a conta e qual a cor do planeta Marte?');
  assert.equal(modelCalled, true);
  assert.equal(result.source, 'model');
  assert.notEqual(result.match, 'combined');
});

test('no-answer suggestions are meaningful, level-aware, and never repeat the asked topic', async () => {
  const motor = createRagMotor({ base });
  const lay = await motor.ask('Qual a cor do céu?');
  assert.equal(lay.semResposta, true);
  assert.ok(Array.isArray(lay.suggestions));
  assert.ok(lay.suggestions.length > 0);
  assert.ok(lay.suggestions.every((entry) => entry.length > 2 && !entry.includes(':') || /^[A-Za-zÀ-ÿ0-9 ]+$/.test(entry)));
  assert.ok(!lay.suggestions.some((entry) => /OAuth|API/i.test(entry)));
  assert.ok(!lay.options || lay.options.length === 0);

  const askedTopic = await motor.ask('Qual o preço de uma bicicleta?');
  assert.equal(askedTopic.semResposta, true);
  assert.ok(!askedTopic.topics.some((topic) => /preço/i.test(topic)));
  assert.ok(!askedTopic.suggestions.some((entry) => /^preço$/i.test(entry)));

  const technical = await motor.ask('Como configurar webhooks assíncronos distribuídos?');
  assert.ok(technical.suggestions.some((entry) => /OAuth|API|autenticação/i.test(entry)));
});

test('no-answer word suggestions only accept strong base/product vocabulary matches', async () => {
  const typoMotor = createRagMotor({
    base: {
      qa: [
        {
          id: 'connect',
          question: 'Como conectar a conta?',
          answer: 'Acesse Configurações e clique em Conectar conta.',
          topic: 'conexão'
        }
      ]
    }
  });
  const typo = await typoMotor.ask('como conecao a conta');
  assert.equal(typo.semResposta, true);
  assert.ok(typo.options.some((option) => /conex/i.test(option)));

  const randomMotor = createRagMotor({ base });
  const random = await randomMotor.ask('como xyzabc a conta');
  assert.equal(random.semResposta, true);
  assert.ok(!random.options.some((option) => ['forma', 'informacao', 'hora', 'definir'].includes(option)));
});

test('no-answer text is host-customisable without forcing the default sentence', async () => {
  const motor = createRagMotor({
    base,
    noAnswerText: 'Ainda não encontrei isso; tente reformular a pergunta.'
  });
  const result = await motor.ask('Qual a cor do céu?');
  assert.equal(result.semResposta, true);
  assert.match(result.text, /^Ainda não encontrei isso/);
  assert.doesNotMatch(result.text, /Não foi capaz de encontrar/);

  const perAsk = await motor.ask('Qual a cor do mar?', {
    noAnswerText: 'Mensagem personalizada desta chamada.'
  });
  assert.match(perAsk.text, /^Mensagem personalizada desta chamada\./);
});

test('truncated model output is repaired to the last complete sentence', async () => {
  const motor = createRagMotor({
    base,
    model: mockModel('Primeira frase completa. Segunda frase cortada no me')
  });
  const result = await motor.ask('Explique um detalhe novo sem correspondência.');
  assert.equal(result.ok, true);
  assert.equal(result.source, 'model');
  assert.equal(result.text, 'Primeira frase completa.');
  assert.doesNotMatch(result.text, /cortada/i);
  assert.match(result.text, /[.!?]$/);
});

test('model output with no complete sentence is never delivered as cut text', async () => {
  const motor = createRagMotor({
    base,
    model: mockModel('Frase unica cortada no meio')
  });
  const result = await motor.ask('Explique um detalhe novo sem correspondência.');
  assert.equal(result.ok, false);
  assert.equal(result.error.type, 'temporary');
  assert.equal(result.error.retryable, true);
  assert.equal(result.text, undefined);
  assert.ok(result.evidence);
});

test('model prompt separates existing from planned and reserves the no-answer marker for unsupported questions', async () => {
  const calls = [];
  const motor = createRagMotor({
    base,
    model: mockModel('Resposta do modelo.', calls)
  });
  await motor.ask('Explique um detalhe novo sem correspondência direta.');
  assert.equal(calls.length, 1);
  assert.match(calls[0].system, /situacao existente/i);
  assert.match(calls[0].system, /planejad/i);
  assert.match(calls[0].system, /realmente nao responder/i);
});

test('model evidence prefers top candidates by relevance when coverage is below the floor', async () => {
  const calls = [];
  const manyBase = {
    qa: [
      { id: 'first', question: 'Pergunta alfa um?', answer: 'Resposta alfa um.' },
      { id: 'second', question: 'Pergunta beta dois?', answer: 'Resposta beta dois.' },
      { id: 'third', question: 'Pergunta gama tres?', answer: 'Resposta gama tres.' },
      { id: 'fourth', question: 'Pergunta delta quatro?', answer: 'Resposta delta quatro.' },
      { id: 'target', question: 'Como usar o recurso específico?', answer: 'Resposta alvo.' }
    ]
  };
  const motor = createRagMotor({
    base: manyBase,
    model: mockModel('Resposta do modelo.', calls)
  });
  await motor.ask('recurso específico detalhe');
  assert.equal(calls.length, 1);
  assert.match(calls[0].system, /\[qa:target\]/);
});

test('sanitizeText strips internal ids when called directly', () => {
  const cleaned = sanitizeText('qa:faq-19 Documento: Texto útil. A base diz que clique.', {
    internalIds: ['faq-19'],
    internalTitles: ['Documento']
  });
  assert.doesNotMatch(cleaned.text, /qa:faq-19|Documento:|A base diz que/i);
  assert.match(cleaned.text, /Texto útil/);
});
