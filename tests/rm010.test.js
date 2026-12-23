import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRagMotor,
  findBackstageLeaks,
  countWords
} from '../src/index.js';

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

const base = {
  qa: [
    {
      id: 'q-connect',
      question: 'Como conectar a conta?',
      answer: 'Acesse Configurações e clique em Conectar conta.',
      topic: 'conexão'
    },
    {
      id: 'q-delivery',
      question: 'Qual o prazo de entrega?',
      answer: 'O prazo de entrega é de 5 dias úteis.',
      topic: 'entrega'
    },
    {
      id: 'q-payment',
      question: 'Quais as formas de pagamento?',
      answer: 'Aceitamos Pix e boleto.',
      topic: 'pagamento'
    },
    {
      id: 'q-pin',
      question: 'Como redefinir o PIN do cartão?',
      answer: 'Abra Cartões e clique em Redefinir PIN.',
      topic: 'cartão'
    },
    {
      id: 'q-tls',
      question: 'Como funciona TLS e criptografia ponta a ponta?',
      answer: 'TLS protege o tráfego em trânsito e a criptografia protege os dados armazenados.',
      topic: 'segurança'
    }
  ]
};

test('hard output gate removes origin mentions from direct, composed, and model answers', async () => {
  const directMotor = createRagMotor({
    base: {
      qa: [
        {
          id: 'direct-origin',
          question: 'Como conectar a conta?',
          answer: 'Segundo a base, acesse Configurações e clique em Conectar conta.'
        }
      ]
    }
  });
  const direct = await directMotor.ask('Como conectar a conta?');
  assert.equal(direct.source, 'direct');
  assert.equal(direct.semResposta, false);
  assert.doesNotMatch(direct.text, /base|faq|fonte|source/i);
  assert.match(direct.text, /Acesse Configurações/);

  const composedMotor = createRagMotor({
    base: {
      qa: [
        {
          id: 'composed-a',
          question: 'Como abrir chamado de entrega?',
          answer: 'A base diz que você deve acessar Pedidos e abrir chamado.',
          topic: 'entrega'
        },
        {
          id: 'composed-b',
          question: 'Como abrir chamado de pagamento?',
          answer: 'De acordo com o FAQ, acesse Finanças e abra chamado.',
          topic: 'pagamento'
        }
      ]
    }
  });
  const composed = await composedMotor.ask(
    'Como abrir chamado de entrega e como abrir chamado de pagamento?'
  );
  assert.equal(composed.match, 'combined');
  assert.equal(composed.semResposta, false);
  assert.equal(findBackstageLeaks(composed.text).length, 0);
  assert.match(composed.text, /Pedidos/);
  assert.match(composed.text, /Finanças/);

  const modelMotor = createRagMotor({
    base,
    model: mockModel(
      'According to the FAQ, use TLS. O provedor de modelo confirmou que a proteção está ativa.'
    )
  });
  const modeled = await modelMotor.ask('Explique TLS avançado sem correspondência direta.');
  assert.equal(modeled.source, 'model');
  assert.equal(findBackstageLeaks(modeled.text).length, 0);
  assert.doesNotMatch(modeled.text, /base|faq|source|modelo|provedor|provider|quota|cota/i);
  assert.match(modeled.text, /TLS/);
});

test('hard output gate blocks quota/provider-only answers and cleans slugs and encoded links', async () => {
  const quotaMotor = createRagMotor({
    base,
    model: mockModel('Você atingiu a cota do provedor de modelo. Tente novamente.')
  });
  const quota = await quotaMotor.ask('Explique um recurso externo sem relação com a base.');
  assert.equal(quota.semResposta, true);
  assert.equal(findBackstageLeaks(quota.text).length, 0);
  assert.doesNotMatch(quota.text, /cota|quota|provedor|provider/i);

  const slugMotor = createRagMotor({
    base: {
      qa: [
        {
          id: 'denuncia-dono-aceito',
          question: 'Como denunciar?',
          answer: 'denuncia-dono-aceito: Envie o relato pelo canal de denúncias.'
        }
      ]
    }
  });
  const slug = await slugMotor.ask('Como denunciar?');
  assert.equal(slug.semResposta, false);
  assert.doesNotMatch(slug.text, /denuncia-dono-aceito/);
  assert.doesNotMatch(slug.text, /^\s*:/);

  const linkMotor = createRagMotor({
    base,
    model: mockModel(
      'Veja [Ajuda](https%3A%2F%2Fnimbus.example%2Fajuda) ou acesse /rota%2Finterna%2Fdetalhe para detalhes.'
    )
  });
  const linked = await linkMotor.ask('Explique um detalhe externo sem relação com a base.');
  assert.equal(linked.semResposta, false);
  assert.doesNotMatch(linked.text, /%2f|%3a|https?:|www\.|\/rota/i);
  assert.equal(linked.links.some((link) => /%2f|%3a/i.test(link.address)), false);
});

test('pure context continues dialogue with six to eight interactions and does not store conversation', async () => {
  const motor = createRagMotor({
    base: {
      chunks: [
        {
          title: 'Senha',
          theme: 'senha',
          text: 'Para alterar a senha, acesse Perfil e clique em Senha.'
        },
        {
          title: 'Cartão',
          theme: 'cartão',
          text: 'Para alterar o PIN do cartão, acesse Cartões e clique em PIN.'
        }
      ]
    }
  });
  const interactions = [
    { question: 'Como alterar o endereço?', answer: 'Acesse Perfil e clique em Endereço.' },
    { question: 'E o telefone?', answer: 'Acesse Perfil e clique em Telefone.' },
    { question: 'Qual o prazo de entrega?', answer: 'O prazo é de 5 dias.' },
    { question: 'Como pagar?', answer: 'Aceitamos Pix.' },
    { question: 'Como conectar?', answer: 'Acesse Configurações.' },
    { question: 'Como trocar a senha?', answer: 'Acesse Perfil e clique em Senha.' },
    { question: 'Como trocar o PIN do cartão?', answer: 'Acesse Cartões e clique em PIN.' },
    { question: 'E para alterar o PIN?', answer: 'Acesse Cartões e clique em PIN.' }
  ];
  const withContext = await motor.ask('como alterar?', {
    context: {
      interactions,
      summary: { level: 'simples', topic: 'cartão' }
    }
  });
  assert.equal(withContext.source, 'direct');
  assert.match(withContext.text, /PIN do cartão/i);
  assert.equal(withContext.contextSummary.interactionCount, 8);

  const withoutContext = await motor.ask('como alterar?');
  assert.equal(withoutContext.contextSummary.interactionCount, 0);
  assert.notEqual(withoutContext.source, 'direct');
});

test('updated context summary marks topic changes', async () => {
  const motor = createRagMotor({ base });
  const result = await motor.ask('Qual o prazo de entrega?', {
    context: {
      interactions: [{ question: 'Como redefinir a senha?', answer: 'Acesse Perfil.' }],
      summary: { level: 'simples', topic: 'senha' }
    }
  });
  assert.equal(result.semResposta, false);
  assert.equal(result.contextSummary.topic, 'entrega');
  assert.equal(result.contextSummary.topicChanged, true);
  assert.deepEqual(result.contextSummary.topicChanges.at(-1), {
    from: 'senha',
    to: 'entrega'
  });
  assert.deepEqual(result.summary, result.contextSummary);
});

test('model prompt receives eight recent interactions and marked topic changes', async () => {
  const calls = [];
  const motor = createRagMotor({
    base,
    model: mockModel('TLS protege o tráfego em trânsito.', calls)
  });
  const interactions = Array.from({ length: 8 }, (_, index) => ({
    question: `Pergunta recente ${index + 1}`,
    answer: `Resposta recente ${index + 1}`
  }));
  await motor.ask('E nesse contexto, explique TLS e criptografia ponta a ponta?', {
    context: {
      interactions: [...Array.from({ length: 4 }, (_, index) => ({
        question: `Pergunta antiga ${index + 1}`,
        answer: `Resposta antiga ${index + 1}`
      })), ...interactions],
      summary: { level: 'avancado', topic: 'criptografia' }
    }
  });
  const system = calls[0].system;
  assert.doesNotMatch(system, /Pergunta antiga/);
  assert.match(system, /Pergunta recente 1/);
  assert.match(system, /Pergunta recente 8/);
  assert.match(system, /nivel=avancado/);
  assert.match(system, /tema=criptografia/);
});

test('no-answer suggestions are sustainable and never repeat the previous suggestion or contact', async () => {
  const motor = createRagMotor({
    base,
    contact: { name: 'Suporte', address: '/suporte' },
    terms: { product: ['FantasmaXYZ'] }
  });
  const first = await motor.ask('Qual a cor do céu?');
  assert.equal(first.semResposta, true);
  assert.ok(first.suggestions.length > 0);
  assert.ok(first.suggestions.every((entry) => !/FantasmaXYZ/i.test(entry)));
  assert.ok(first.topics.every((entry) => base.qa.some((item) => item.topic === entry)));
  assert.ok(first.contact);
  assert.match(first.text, /Suporte/);

  const previousSuggestions = new Set(
    [...first.suggestions, ...first.topics, ...first.options, ...first.nearbyQuestions].map((entry) =>
      String(entry).toLowerCase()
    )
  );
  const second = await motor.ask('Qual a cor do mar?', {
    context: {
      interactions: [{ question: 'Qual a cor do céu?', answer: first.text }],
      summary: first.contextSummary
    }
  });
  assert.equal(second.semResposta, true);
  assert.equal(second.contact, null);
  assert.doesNotMatch(second.text, /entre em contato|Suporte/i);
  for (const entry of [...second.suggestions, ...second.topics, ...second.options, ...second.nearbyQuestions]) {
    assert.equal(previousSuggestions.has(String(entry).toLowerCase()), false, `repeated ${entry}`);
  }
  if (second.nearbyQuestions[0]) {
    const followed = await motor.ask(second.nearbyQuestions[0]);
    assert.equal(followed.semResposta, false);
  }
});

test('composed and direct message parts average 20 to 25 words and never split a long sentence', async () => {
  const longA =
    'Primeira frase com dez palavras para testar o tamanho da mensagem aqui. ' +
    'Segunda frase também tem cerca de dez palavras para completar o teste. ' +
    'Terceira frase adicional com aproximadamente dez palavras para ver o agrupamento. ' +
    'Quarta frase final com mais ou menos dez palavras para fechar o texto.';
  const longB =
    'Outra primeira frase longa com dez palavras para testar o segundo item da resposta. ' +
    'Outra segunda frase com dez palavras para completar o segundo item. ' +
    'Outra terceira frase com dez palavras para ver o agrupamento final.';
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'long-a',
          question: 'Como fazer entrega especial?',
          answer: longA,
          topic: 'entrega'
        },
        {
          id: 'long-b',
          question: 'Como fazer pagamento especial?',
          answer: longB,
          topic: 'pagamento'
        }
      ]
    }
  });
  const combined = await motor.ask(
    'Como fazer entrega especial e como fazer pagamento especial?'
  );
  assert.equal(combined.match, 'combined');
  assert.ok(combined.parts.length >= 4);
  assert.equal(combined.text, combined.parts.join('\n\n'));
  const counts = combined.parts.map((part) => countWords(part));
  const average = counts.reduce((sum, count) => sum + count, 0) / counts.length;
  assert.ok(average >= 20 && average <= 25, `average was ${average}`);

  const genuinelyLongSentence =
    'Esta e uma unica frase genuinamente longa que nao pode ser resumida nem dividida em partes menores porque cada detalhe dela precisa permanecer junto para manter o sentido completo da explicacao tecnica solicitada pelo visitante.';
  const single = createRagMotor({
    base: {
      qa: [{ id: 'single-long', question: 'Explique o detalhe técnico?', answer: genuinelyLongSentence }]
    }
  });
  const singleResult = await single.ask('Explique o detalhe técnico?');
  assert.equal(singleResult.parts.length, 1);
  assert.equal(singleResult.parts[0], genuinelyLongSentence);
});

test('advanced answers carry a precise summary plus host-supplied deeper direction without beginner framing', async () => {
  const calls = [];
  const motor = createRagMotor({
    base,
    deeperMaterial: { name: 'Guia avancado de TLS', address: '/guia-tls' },
    model: mockModel('TLS protege o tráfego em trânsito.', calls)
  });
  const answer = await motor.ask('Qual a diferença entre TLS e criptografia ponta a ponta?');
  assert.equal(answer.level, 'avancado');
  assert.equal(answer.source, 'model');
  assert.match(answer.text, /TLS protege o tráfego em trânsito/);
  assert.match(answer.text, /Para aprofundar: Guia avancado de TLS/);
  assert.ok(answer.links.some((link) => link.name === 'Guia avancado de TLS'));
  assert.doesNotMatch(answer.text, /analogia|como uma senha|iniciante/i);
  assert.match(calls[0].system, /Material de aprofundamento fornecido pelo dono: Guia avancado de TLS/);
  assert.match(calls[0].system, /nao use enquadramento de iniciante/i);

  const outOfScopeMotor = createRagMotor({
    base,
    deeperMaterial: { name: 'Guia avancado de TLS', address: '/guia-tls' },
    model: mockModel('SEM_RESPOSTA')
  });
  const outOfScope = await outOfScopeMotor.ask(
    'Como funciona a revogação de escopos OAuth em TLS avançado?',
    {
      context: {
        summary: {
          level: 'avancado',
          topic: 'TLS',
          summary: 'TLS protege o tráfego em trânsito.'
        },
        interactions: []
      }
    }
  );
  assert.equal(outOfScope.level, 'avancado');
  assert.equal(outOfScope.semResposta, true);
  assert.match(outOfScope.text, /Resumo: TLS protege o tráfego em trânsito/);
  assert.match(outOfScope.text, /Para aprofundar: Guia avancado de TLS/);
  assert.ok(outOfScope.links.some((link) => link.name === 'Guia avancado de TLS'));
  assert.doesNotMatch(outOfScope.text, /como uma senha|analogia|iniciante|Posso ajudar com temas/i);
  assert.deepEqual(outOfScope.suggestions, []);
  assert.deepEqual(outOfScope.options, []);

  const linkFallbackMotor = createRagMotor({
    base: {
      qa: [
        {
          id: 'q-tls-link',
          question: 'Como funciona TLS e criptografia ponta a ponta?',
          answer: 'TLS protege o tráfego em trânsito e a criptografia protege os dados armazenados.',
          topic: 'segurança',
          links: [{ name: 'Guia avancado de TLS', address: '/guia-tls' }]
        }
      ]
    },
    model: mockModel('TLS protege o tráfego em trânsito.')
  });
  const fallbackAnswer = await linkFallbackMotor.ask(
    'Qual a diferença entre TLS e criptografia ponta a ponta?'
  );
  assert.equal(fallbackAnswer.level, 'avancado');
  assert.ok(fallbackAnswer.links.some((link) => link.name === 'Guia avancado de TLS'));
  assert.match(fallbackAnswer.text, /Guia avancado de TLS/);
});
