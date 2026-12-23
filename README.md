# ragmotor

Lightweight RAG engine that answers questions from a knowledge base provided by the host system: meaning-based search, tolerance for badly written questions, and direct answers from the base before calling the model.

Pacote npm ESM, sem dependências de execução. O motor é puro: não entrega base de conhecimento, não guarda conversa nem pergunta e mantém a chave do modelo apenas em memória.

## Uso

```js
import { createRagMotor } from 'ragmotor';

const motor = createRagMotor({
  base: {
    qa: [
      { question: 'Como conectar a conta?', answer: 'Acesse Configurações e clique em Conectar conta.', topic: 'conexão' }
    ],
    documents: [
      { title: 'Boleto', text: '# Segunda via\nPara emitir a segunda via do boleto, acesse Meus Pagamentos e clique em Segunda Via.' }
    ]
  },
  terms: {
    product: ['AideHandle'],
    synonyms: { AideHandle: ['ajuda'] }
  },
  termContext: 'AideHandle é a ferramenta de ajuda.',
  writingRules: ['Use frases curtas.'],
  model: {
    provider: 'opencode-go', // openai, anthropic, google/gemini, openrouter, groq, mistral
    model: 'glm-5',
    apiKey: process.env.OPENCODE_API_KEY
  }
});

const result = await motor.ask('como conetar a conta?', {
  context: {
    interactions: [{ question: 'Pergunta anterior', answer: 'Resposta anterior' }],
    summary: { level: 'simples', topic: 'conta' }
  }
});

// { ok: true, semResposta: false, text, links: [{ name, address }], source: 'direct' | 'model' | 'none', ... }
```

## Saída

- `text`: resposta pronta e limpa, sem marcação crua, rota solta ou código.
- `links`: lista separada de `{ name, address }`.
- `semResposta`: `true` quando o motor não encontrou resposta; inclui `options`, `topics`, `nearbyQuestions` e `contact`.
- `warnings`: avisos ao sistema, como `termo-inconsistente`.
- `error`: em falha do modelo, objeto padronizado `{ type: 'quota' | 'temporary' | 'configuration', retryable, ownerProblem, retryAfterSeconds? }`. A chave nunca é incluída.

## Testes

```bash
npm test
```
