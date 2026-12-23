import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor } from '../src/index.js';

const base = {
  qa: [
    { question: 'Como conectar a conta?', answer: 'Acesse Configurações e clique em Conectar conta.' }
  ]
};

function motorWithResponse(text, extra = {}) {
  return createRagMotor({
    base,
    terms: { product: ['AideHandle'] },
    termContext: 'AideHandle e a ferramenta de ajuda.',
    writingRules: ['Use frases curtas.', 'Nao use girias.'],
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-super-secreta',
      adapter: {
        async complete() {
          return { text };
        }
      },
      ...extra
    }
  });
}

test('model request joins rules, terms, context, and level', async () => {
  let captured;
  const motor = createRagMotor({
    base,
    terms: { product: ['AideHandle'] },
    termContext: 'AideHandle e a ferramenta de ajuda.',
    writingRules: ['Use frases curtas.'],
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-teste',
      adapter: {
        async complete(request) {
          captured = request;
          return { text: 'Resposta do modelo.' };
        }
      }
    }
  });

  const result = await motor.ask('Como configurar isso na API?', {
    context: {
      interactions: [
        { question: 'Pergunta 1', answer: 'Resposta 1' },
        { question: 'Pergunta 2', answer: 'Resposta 2' },
        { question: 'Pergunta 3', answer: 'Resposta 3' },
        { question: 'Pergunta 4', answer: 'Resposta 4' },
        { question: 'Pergunta 5', answer: 'Resposta 5' },
        { question: 'Pergunta 6', answer: 'Resposta 6' },
        { question: 'Pergunta 7', answer: 'Resposta 7' },
        { question: 'Pergunta 8', answer: 'Resposta 8' },
        { question: 'Pergunta 9', answer: 'Resposta 9' },
        { question: 'Pergunta 10', answer: 'Resposta 10' }
      ],
      summary: { level: 'intermediario', topic: 'conta' }
    }
  });

  assert.equal(result.source, 'model');
  assert.equal(result.level, 'avancado');
  assert.match(captured.system, /Responda somente com o que esta na base/);
  assert.match(captured.system, /Nao use absolutos nem garantias/);
  assert.match(captured.system, /tela, botao ou passo/);
  assert.match(captured.system, /termo tecnico/i);
  assert.match(captured.system, /nome da pagina/);
  assert.match(captured.system, /Termos do produto/);
  assert.match(captured.system, /AideHandle/);
  assert.match(captured.system, /AideHandle e a ferramenta de ajuda/);
  assert.match(captured.system, /Use frases curtas/);
  assert.match(captured.system, /Pergunta 3/);
  assert.match(captured.system, /Pergunta 10/);
  assert.doesNotMatch(captured.system, /Pergunta 1\n/);
  assert.doesNotMatch(captured.system, /Pergunta 2\n/);
  assert.match(captured.system, /nivel=intermediario/);
  assert.match(captured.system, /tema=conta/);
  assert.match(captured.system, /Nivel da resposta: avancado/);
  assert.equal(captured.messages[0].content, 'Como configurar isso na API?');
});

test('previous context is included only when the question needs it', async () => {
  let captured;
  const motor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-teste',
      adapter: {
        async complete(request) {
          captured = request;
          return { text: 'Resposta.' };
        }
      }
    }
  });

  await motor.ask('Como funciona o cadastro?', {
    context: {
      interactions: [{ question: 'Pergunta antiga', answer: 'Resposta antiga' }],
      summary: { level: 'simples', topic: 'cadastro' }
    }
  });
  assert.doesNotMatch(captured.system, /Pergunta antiga/);
  assert.match(captured.system, /tema=cadastro/);
});

test('output is always clean: no raw markup, loose route, or raw link', async () => {
  const motor = motorWithResponse(
    '**Veja** [Ajuda](/ajuda) para *conectar* sua conta `/rota/interna` [x] https://foo.bar/baz <b>agora</b>.'
  );
  const result = await motor.ask('xyzabc');
  assert.equal(result.ok, true);
  assert.equal(result.source, 'model');
  assert.doesNotMatch(result.text, /[*\[\]`<>]/);
  assert.doesNotMatch(result.text, /\/rota\/interna/);
  assert.doesNotMatch(result.text, /https?:\/\//);
  assert.match(result.text, /Veja Ajuda para conectar sua conta/);
  assert.match(result.text, /[.!?]$/);
  assert.deepEqual(result.links, [{ name: 'Ajuda', address: '/ajuda' }]);
});

test('model no-answer becomes semResposta without leaking the internal marker', async () => {
  const motor = motorWithResponse('SEM_RESPOSTA');
  const result = await motor.ask('xyzabc');
  assert.equal(result.semResposta, true);
  assert.doesNotMatch(result.text, /SEM_RESPOSTA/);
  assert.match(result.text, /^Não foi capaz de encontrar uma resposta para a pergunta\./);
});

test('quota error is standardized with wait time and without leaking the key', async () => {
  const apiKey = 'chave-secreta-123';
  const motor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey,
      fetch: async () =>
        new Response(
          JSON.stringify({ error: { message: `quota excedida para ${apiKey}` } }),
          { status: 429, headers: { 'content-type': 'application/json', 'retry-after': '30' } }
        )
    }
  });
  const result = await motor.ask('xyzabc');
  assert.equal(result.ok, false);
  assert.equal(result.error.type, 'quota');
  assert.equal(result.error.retryable, true);
  assert.equal(result.error.ownerProblem, false);
  assert.equal(result.error.retryAfterSeconds, 30);
  assert.equal(result.text, undefined);
  assert.ok(!JSON.stringify(result).includes(apiKey));
});

test('temporary error: provider failure asks for retry', async () => {
  const motor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-teste',
      fetch: async () =>
        new Response(JSON.stringify({ error: { message: 'service unavailable' } }), {
          status: 503,
          headers: { 'content-type': 'application/json' }
        })
    }
  });
  const result = await motor.ask('xyzabc');
  assert.equal(result.ok, false);
  assert.equal(result.error.type, 'temporary');
  assert.equal(result.error.retryable, true);
  assert.equal(result.error.ownerProblem, false);
  assert.equal(result.text, undefined);
});

test('temporary network error is also standardized', async () => {
  const motor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-teste',
      fetch: async () => {
        throw new Error('fetch failed');
      }
    }
  });
  const result = await motor.ask('xyzabc');
  assert.equal(result.ok, false);
  assert.equal(result.error.type, 'temporary');
  assert.equal(result.error.retryable, true);
});

test('configuration error: invalid key is an owner problem', async () => {
  const apiKey = 'chave-invalida-xyz';
  const motor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey,
      fetch: async () =>
        new Response(JSON.stringify({ error: { message: `Invalid API key ${apiKey}` } }), {
          status: 401,
          headers: { 'content-type': 'application/json' }
        })
    }
  });
  const result = await motor.ask('xyzabc');
  assert.equal(result.ok, false);
  assert.equal(result.error.type, 'configuration');
  assert.equal(result.error.retryable, false);
  assert.equal(result.error.ownerProblem, true);
  assert.equal(result.text, undefined);
  assert.ok(!JSON.stringify(result).includes(apiKey));
});

test('configuration error: missing key does not call the provider', async () => {
  let called = false;
  const motor = createRagMotor({
    base,
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: '',
      fetch: async () => {
        called = true;
        return new Response('{}');
      }
    }
  });
  const result = await motor.ask('xyzabc');
  assert.equal(called, false);
  assert.equal(result.error.type, 'configuration');
  assert.equal(result.error.ownerProblem, true);
});

test('OpenCode Go adapter uses the configured endpoint and Bearer', async () => {
  const calls = [];
  const motor = createRagMotor({
    base,
    model: {
      provider: 'opencode-go',
      model: 'glm-5',
      apiKey: 'chave-opencode',
      fetch: async (url, options) => {
        calls.push({ url, options });
        return new Response(
          JSON.stringify({ choices: [{ message: { content: 'Resposta via OpenCode Go.' } }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
    }
  });
  const result = await motor.ask('xyzabc');
  assert.equal(result.source, 'model');
  assert.equal(result.text, 'Resposta.');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://opencode.ai/zen/go/v1/chat/completions');
  assert.equal(calls[0].options.headers.authorization, 'Bearer chave-opencode');
  assert.ok(!JSON.stringify(result).includes('chave-opencode'));
});

test('inconsistent term warning between context and base', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { question: 'O que é AideHandle?', answer: 'O AideHandle conecta sistemas.', topic: 'AideHandle' }
      ]
    },
    terms: { product: ['AideHandle'] }
  });

  const result = await motor.ask('o que é AideHandle?', {
    context: { interactions: [{ question: 'Aide Handle serve para quê?', answer: '' }] }
  });
  assert.equal(result.source, 'direct');
  assert.ok(Array.isArray(result.warnings));
  const warning = result.warnings.find((entry) => entry.type === 'termo-inconsistente');
  assert.ok(warning);
  assert.equal(warning.term, 'AideHandle');
  assert.ok(warning.variants.includes('Aide Handle'));
  assert.ok(warning.variants.includes('AideHandle'));
  assert.match(result.text, /AideHandle/);
});
