import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor, buildLexicon, resolveQuestion } from '../src/index.js';

test('layer 1: owner synonym resolves to the product term', () => {
  const lexicon = buildLexicon({
    terms: { product: ['AideHandle'], synonyms: { AideHandle: ['ajuda'] } }
  });
  const resolved = resolveQuestion('como pedir ajuda', lexicon);
  assert.ok(resolved.layersUsed.includes('synonym'));
  assert.ok(resolved.resolutions.some((r) => r.layer === 'synonym' && r.original === 'ajuda'));
  assert.deepEqual(resolved.tokens, ['pedir', 'aidehandle']);
});

test('layer 2: similarity recognizes aidhande, andehandle, coneçao and conetar', () => {
  const lexicon = buildLexicon({
    terms: { product: ['AideHandle'] }
  });

  const aidhande = resolveQuestion('aidhande', lexicon);
  assert.deepEqual(aidhande.tokens, ['aidehandle']);
  assert.equal(aidhande.resolutions[0].layer, 'similarity');

  const andehandle = resolveQuestion('andehandle', lexicon);
  assert.deepEqual(andehandle.tokens, ['aidehandle']);

  const coneçao = resolveQuestion('coneçao', lexicon);
  assert.deepEqual(coneçao.tokens, ['conexao']);

  const conetar = resolveQuestion('conetar', lexicon);
  assert.deepEqual(conetar.tokens, ['conectar']);
});

test('layer 2: misspelled question finds a direct answer', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { question: 'Como conectar a conta?', answer: 'Acesse Configurações e clique em Conectar conta.' },
        { question: 'O que é AideHandle?', answer: 'O AideHandle é a ferramenta de ajuda.' }
      ]
    },
    terms: { product: ['AideHandle'] }
  });

  const connection = await motor.ask('como conetar a conta?');
  assert.equal(connection.source, 'direct');
  assert.match(connection.text, /Conectar conta/);

  const aid = await motor.ask('o que é aidhande?');
  assert.equal(aid.source, 'direct');
  assert.match(aid.text, /AideHandle/);
});

test('swapped syllable in a known term is recognized', () => {
  const lexicon = buildLexicon({ terms: { product: ['AideHandle'] } });
  const resolved = resolveQuestion('handleaide', lexicon);
  assert.deepEqual(resolved.tokens, ['aidehandle']);
});

test('layer 3: model understands the question when nothing matched', async () => {
  const calls = [];
  const motor = createRagMotor({
    base: {
      qa: [{ question: 'Como conectar a conta?', answer: 'Acesse Configurações e clique em Conectar conta.' }]
    },
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-teste',
      adapter: {
        async complete(request) {
          calls.push(request);
          return { text: 'Use a área de configurações para conectar sua conta.' };
        }
      }
    }
  });

  const result = await motor.ask('xyzabc qwerto');
  assert.equal(calls.length, 1);
  assert.equal(result.source, 'model');
  assert.equal(result.ok, true);
  assert.match(result.text, /configurações/i);
  assert.match(calls[0].messages[0].content, /xyzabc qwerto/);
  assert.match(calls[0].system, /Base de conhecimento/);
});

test('near-tie between words returns options without calling the model or guessing the topic', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base: {
      qa: [{ question: 'O que é Ferramenta?', answer: 'Ferramenta é um recurso.' }]
    },
    terms: { product: ['Ferramenta', 'Ferramento'] },
    model: {
      provider: 'openai',
      model: 'modelo-teste',
      apiKey: 'chave-teste',
      adapter: {
        async complete() {
          modelCalled = true;
          return { text: 'nao deveria chamar' };
        }
      }
    }
  });

  const result = await motor.ask('ferramenti');
  assert.equal(result.semResposta, true);
  assert.equal(result.needsClarification, true);
  assert.deepEqual([...result.options].sort(), ['Ferramenta', 'Ferramento'].sort());
  assert.match(result.text, /Por acaso você não estava se referindo a/);
  assert.equal(modelCalled, false);
});
