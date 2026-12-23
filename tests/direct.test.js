import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor } from '../src/index.js';

const base = {
  qa: [
    { question: 'Como conectar a conta?', answer: 'Acesse Configurações e clique em Conectar conta.', topic: 'conexão' },
    { question: 'O que é AideHandle?', answer: 'O AideHandle é a ferramenta de ajuda.', topic: 'AideHandle' },
    { question: 'Qual o prazo de entrega?', answer: 'O prazo de entrega é de 5 dias úteis.', topic: 'entrega' },
    { question: 'Quais as formas de pagamento?', answer: 'Aceitamos boleto, cartão e Pix.', topic: 'pagamento' }
  ],
  documents: [
    {
      title: 'Boleto',
      text: [
        '# Segunda via',
        'Para emitir a segunda via do boleto, acesse a área Meus Pagamentos e clique em Segunda Via.',
        '',
        '# Troca de plano',
        'Para trocar de plano, acesse Configurações e clique em Planos.'
      ].join('\n')
    }
  ]
};

test('direct answer without model returns the stored base answer', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base,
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

  const result = await motor.ask('como conetar a conta');
  assert.equal(result.ok, true);
  assert.equal(result.semResposta, false);
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'qa');
  assert.equal(result.text, 'Acesse Configurações e clique em Conectar conta.');
  assert.equal(modelCalled, false);
});

test('loose document is sliced by topic and a chunk answers on its own', async () => {
  const motor = createRagMotor({ base });
  const stats = motor.getStats();
  assert.equal(stats.chunkCount, 2);

  const result = await motor.ask('como emitir segunda via boleto');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'chunk');
  assert.match(result.text, /segunda via do boleto/i);
  assert.doesNotMatch(result.text, /trocar de plano/i);
});

test('pre-sliced base is handled like a loose document', async () => {
  const motor = createRagMotor({
    base: {
      chunks: [
        { title: 'Segunda via', theme: 'boleto segunda via', text: 'Para emitir a segunda via do boleto, acesse Meus Pagamentos.' },
        { title: 'Troca de plano', theme: 'plano troca', text: 'Para trocar de plano, acesse Configurações e clique em Planos.' }
      ]
    }
  });
  const result = await motor.ask('como tirar segunda via do boleto');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'chunk');
  assert.match(result.text, /segunda via do boleto/i);
});

test('two items together answer without model and are delivered organized', async () => {
  let modelCalled = false;
  const motor = createRagMotor({
    base,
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
  const result = await motor.ask('prazo de entrega e formas de pagamento');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'combined');
  assert.match(result.text, /prazo de entrega/i);
  assert.match(result.text, /formas de pagamento|boleto, cartão e Pix/i);
  assert.match(result.text, /entrega:/);
  assert.match(result.text, /pagamento:/);
  assert.equal(result.items.length, 2);
  assert.equal(modelCalled, false);
});

test('previous context breaks an ambiguous topic tie', async () => {
  const motor = createRagMotor({
    base: {
      chunks: [
        { title: 'Senha', theme: 'senha', text: 'Para alterar a senha, acesse Perfil e clique em Senha.' },
        { title: 'Endereço', theme: 'endereço', text: 'Para alterar o endereço, acesse Perfil e clique em Endereço.' }
      ]
    }
  });

  const password = await motor.ask('como alterar', {
    context: { interactions: [{ question: 'como trocar senha?', answer: '' }] }
  });
  assert.equal(password.source, 'direct');
  assert.match(password.text, /alterar a senha/i);

  const address = await motor.ask('como alterar', {
    context: { interactions: [{ question: 'como mudar endereço?', answer: '' }] }
  });
  assert.equal(address.source, 'direct');
  assert.match(address.text, /alterar o endereço/i);
});

test('owner synonym is the first recognition layer', async () => {
  const motor = createRagMotor({
    base,
    terms: {
      product: ['AideHandle'],
      synonyms: { AideHandle: ['ajuda'] }
    }
  });
  const result = await motor.ask('o que é ajuda?');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'qa');
  assert.match(result.text, /AideHandle/);
});
