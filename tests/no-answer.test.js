import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor } from '../src/index.js';

const base = {
  qa: [
    { question: 'Como conectar a conta?', answer: 'Acesse Configurações e clique em Conectar conta.', topic: 'conexão' },
    { question: 'Qual o prazo de entrega?', answer: 'O prazo de entrega é de 5 dias úteis.', topic: 'entrega' }
  ]
};

test('sem resposta com sugestao de palavra semelhante', async () => {
  const motor = createRagMotor({ base });
  const result = await motor.ask('como conecao a conta');

  assert.equal(result.ok, true);
  assert.equal(result.semResposta, true);
  assert.match(result.text, /^Não foi capaz de encontrar uma resposta para a pergunta\./);
  assert.match(result.text, /Por acaso você não estava se referindo a .*\?/);
  assert.ok(result.options.some((option) => /conex/i.test(option)));
  assert.ok(result.topics.includes('conexão'));
});

test('sem resposta sem palavra semelhante oferece tema, pergunta vizinha e contato por ultimo', async () => {
  const motor = createRagMotor({
    base,
    contact: { name: 'Suporte', address: '/suporte' }
  });
  const result = await motor.ask('xyzabc prazo');

  assert.equal(result.semResposta, true);
  assert.match(result.text, /^Não foi capaz de encontrar uma resposta para a pergunta\./);
  assert.doesNotMatch(result.text, /Por acaso você não estava se referindo/);
  assert.ok(result.topics.length > 0);
  assert.ok(result.nearbyQuestions.some((question) => /prazo de entrega/i.test(question)));
  assert.ok(result.contact);
  assert.match(result.text, /Suporte/);
  assert.ok(result.links.some((link) => link.name === 'Suporte' && link.address === '/suporte'));
  assert.ok(result.text.indexOf('Suporte') > result.text.indexOf('perguntar'));
});
