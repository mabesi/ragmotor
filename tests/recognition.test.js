import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor, buildLexicon, resolveQuestion } from '../src/index.js';

test('camada 1: sinonimo do dono resolve para o termo do produto', () => {
  const lexicon = buildLexicon({
    terms: { product: ['AideHandle'], synonyms: { AideHandle: ['ajuda'] } }
  });
  const resolved = resolveQuestion('como pedir ajuda', lexicon);
  assert.ok(resolved.layersUsed.includes('synonym'));
  assert.ok(resolved.resolutions.some((r) => r.layer === 'synonym' && r.original === 'ajuda'));
  assert.deepEqual(resolved.tokens, ['pedir', 'aidehandle']);
});

test('camada 2: semelhanca reconhece aidhande, andehandle, coneçao e conetar', () => {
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

test('camada 2: escrita errada na pergunta encontra resposta direta', async () => {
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

test('sílaba trocada em termo conhecido reconhece o termo', () => {
  const lexicon = buildLexicon({ terms: { product: ['AideHandle'] } });
  const resolved = resolveQuestion('handleaide', lexicon);
  assert.deepEqual(resolved.tokens, ['aidehandle']);
});

test('camada 3: modelo entende a pergunta quando nada casou', async () => {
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

test('empate entre palavras proximas devolve opcoes sem chamar modelo nem chutar tema', async () => {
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
