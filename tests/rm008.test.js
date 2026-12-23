import test from 'node:test';
import assert from 'node:assert/strict';
import { createRagMotor } from '../src/index.js';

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

test('final output gate strips identifiers, slugs, empty placeholders, and base mentions', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        {
          id: 'faq-51',
          question: 'Como conectar?',
          answer: 'faq-51 ( ) A base diz que você deve abrir Configurações.',
          topic: 'conexão'
        }
      ]
    }
  });
  const result = await motor.ask('Como conectar?');
  assert.equal(result.source, 'direct');
  assert.doesNotMatch(result.text, /faq-51/);
  assert.doesNotMatch(result.text, /\(\s*\)/);
  assert.doesNotMatch(result.text, /A base diz/i);
  assert.match(result.text, /abrir Configurações/);
});

test('final output gate removes slug and model provider/quota mentions', async () => {
  const slugMotor = createRagMotor({
    base: { qa: [{ id: 'denuncia-dono-aceito', question: 'Como denunciar?', answer: 'denuncia-dono-aceito: Envie o relato pelo canal de denúncias.' }] }
  });
  const slugResult = await slugMotor.ask('Como denunciar?');
  assert.doesNotMatch(slugResult.text, /denuncia-dono-aceito/);
  assert.match(slugResult.text, /Envie o relato/);

  const leakMotor = createRagMotor({
    base: { qa: [{ id: 'other', question: 'Outra pergunta?', answer: 'Outra resposta.' }] },
    model: mockModel('Você atingiu a cota do provedor de modelo. Tente novamente.')
  });
  const leakResult = await leakMotor.ask('Pergunta totalmente nova sem relação.');
  assert.equal(leakResult.semResposta, true);
  assert.doesNotMatch(leakResult.text, /cota|quota|provedor|provider/i);
});

test('combined answer never repeats the same closing sentence', async () => {
  const closing = 'Fale com o suporte para mais detalhes.';
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'part-a', question: 'Como abrir chamado de entrega?', answer: `Acesse Pedidos e escolha Abrir chamado. ${closing}`, topic: 'entrega' },
        { id: 'part-b', question: 'Como abrir chamado de pagamento?', answer: `Acesse Finanças e escolha Abrir chamado. ${closing}`, topic: 'pagamento' }
      ]
    }
  });
  const result = await motor.ask('Como abrir chamado de entrega e como abrir chamado de pagamento?');
  assert.equal(result.source, 'direct');
  assert.equal(result.match, 'combined');
  const occurrences = result.text.split(new RegExp(closing, 'g')).length - 1;
  assert.equal(occurrences, 1);
});

test('contradictory combined composition falls back to the single best item', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'retained', question: 'Qual o prazo de retenção do histórico?', answer: 'O histórico é mantido por 5 anos.', topic: 'histórico' },
        { id: 'deleted', question: 'Quando o histórico é apagado?', answer: 'O histórico é apagado após 30 dias.', topic: 'histórico' }
      ]
    }
  });
  const result = await motor.ask('Qual o prazo de retenção do histórico e quando o histórico é apagado?');
  assert.equal(result.source, 'direct');
  assert.notEqual(result.match, 'combined');
  const hasFiveYears = /5 anos/.test(result.text);
  const hasThirtyDays = /30 dias/.test(result.text);
  assert.notEqual(hasFiveYears, hasThirtyDays);
});

test('absolute security promises are softened in direct and model output', async () => {
  const directMotor = createRagMotor({
    base: { qa: [{ id: 'secure', question: 'A conexão é segura?', answer: 'Sim, a conexão é 100% segura e totalmente protegida.' }] }
  });
  const direct = await directMotor.ask('A conexão é segura?');
  assert.doesNotMatch(direct.text, /100\s*%|totalmente protegida|totalmente seguro|garantido|segurança absoluta/i);

  const modelMotor = createRagMotor({
    base: { qa: [{ id: 'secure2', question: 'Como funciona a proteção?', answer: 'Usa TLS.' }] },
    model: mockModel('A proteção é 100% segura e garantida; segurança absoluta.')
  });
  const modelResult = await modelMotor.ask('Explique outro detalhe de proteção sem correspondência.');
  assert.equal(modelResult.ok, true);
  assert.doesNotMatch(modelResult.text, /100\s*%|garantida|segurança absoluta/i);
});

test('weak or off-topic evidence never answers about a different subject', async () => {
  const motor = createRagMotor({
    base: {
      qa: [
        { id: 'delete', question: 'Como excluir minha conta?', answer: 'A exclusão encerra o acesso após o período pago.', topic: 'conta' }
      ]
    }
  });
  const wrongTopic = await motor.ask('O que é pago?');
  assert.equal(wrongTopic.semResposta, true);
  assert.doesNotMatch(wrongTopic.text, /excluir|exclusão|encerra o acesso|período pago/i);

  const genericWeak = await motor.ask('Como funciona a conta?');
  assert.equal(genericWeak.semResposta, true);
  assert.equal(genericWeak.needsClarification, true);
  assert.match(genericWeak.text, /Sobre qual assunto/);
});

test('quota/provider errors stay engine events with no answer text', async () => {
  const motor = createRagMotor({
    base: { qa: [{ id: 'q', question: 'Pergunta?', answer: 'Resposta.' }] },
    model: {
      provider: 'openai',
      model: 'mock',
      apiKey: 'test-key',
      fetch: async () =>
        new Response(JSON.stringify({ error: { message: 'quota exceeded' } }), {
          status: 429,
          headers: { 'content-type': 'application/json', 'retry-after': '12' }
        })
    }
  });
  const result = await motor.ask('Pergunta nova sem relação');
  assert.equal(result.ok, false);
  assert.equal(result.error.type, 'quota');
  assert.equal(result.error.retryAfterSeconds, 12);
  assert.equal(result.text, undefined);
  assert.equal(result.source, undefined);
  assert.equal(result.semResposta, undefined);
});

test('question level is recorded and drives prompt framing', async () => {
  const techCalls = [];
  const techMotor = createRagMotor({
    base: { qa: [{ id: 'sec', question: 'Os dados ficam criptografados?', answer: 'Usa TLS e AES-256.' }] },
    model: mockModel('TLS protege o tráfego e AES-256 protege o repouso.', techCalls)
  });
  const tech = await techMotor.ask('Qual a diferença entre criptografia ponta a ponta e TLS, e como funciona a revogação de escopos OAuth?');
  assert.equal(tech.level, 'avancado');
  assert.match(techCalls[0].system, /nao use enquadramento de iniciante/i);
  assert.match(techCalls[0].system, /sem analogia basica/i);

  const simpleCalls = [];
  const simpleMotor = createRagMotor({
    base: { qa: [{ id: 'key', question: 'O que é uma chave de acesso?', answer: 'É um código de acesso.' }] },
    model: mockModel('Uma chave de acesso é como uma senha. Em seguida, guarde-a em local seguro.', simpleCalls)
  });
  const simple = await simpleMotor.ask('Me explica de forma simples o que é uma chave?');
  assert.equal(simple.level, 'simples');
  assert.match(simpleCalls[0].system, /analogia concreta e curta/i);
  assert.match(simpleCalls[0].system, /proximo passo pratico/i);
});
