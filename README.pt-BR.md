<p align="center">
  <img src="docs/assets/logo.webp" alt="ragmotor" width="520">
</p>

<p align="center"><strong>Resposta da base primeiro. Modelo só quando precisa.</strong></p>

<p align="center"><a href="README.md">Read in English</a></p>

Motor de RAG leve que responde perguntas a partir de uma base de conhecimento fornecida pelo sistema dono: busca por sentido, tolerância a pergunta mal escrita e resposta direta da base antes de chamar o modelo.

![Banner do ragmotor](docs/assets/banner.webp)

## Por que ragmotor

A maioria das perguntas de FAQ não precisa de modelo de IA. Precisa da resposta certa da base, rápido e sem custo. O ragmotor é um motor puro: não entrega base de conhecimento, não entrega painel e não guarda conversa. O seu sistema fornece a base, os termos do produto e a chave do modelo. O motor busca, decide, chama o modelo só quando precisa, limpa a saída e devolve a resposta pronta.

- **Resposta direta primeiro.** Pergunta suficientemente parecida com uma da base é respondida direto da base, sem chamada ao modelo, sem custo e sem gastar cota.
- **Documentos também.** Documento solto é fatiado em trechos por assunto pelo motor. Trecho completo responde sozinho; trecho parcial vai ao modelo quando a resposta precisa juntar pedaços.
- **Pergunta mal escrita funciona.** Sinônimo do dono, semelhança de som e de letras e, por fim, o modelo entendendo a pergunta. Termo do produto escrito errado é reconhecido sem corrigir a escrita da pessoa.
- **Escolha por sentido.** O tema sai da pergunta inteira, não de palavra solta. Palavras vizinhas e contexto anterior desempatam, para "limites" de conversa não desviar para limite de gasto.
- **Saída limpa.** Texto pronto e links separados. Nada de marcação crua, rota solta ou frase cortada chegando ao visitante.
- **Erro padronizado.** Cota, falha temporária e problema de configuração voltam tipados, para o visitante nunca ver erro genérico nem detalhe interno.
- **Sem pilha pesada de RAG.** Sem banco de vetores, sem serviço de embedding, sem dependência de execução. ESM, Node.js 18+.

## Instalação

```bash
npm install ragmotor
```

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
    product: ['Acme'],
    synonyms: { Acme: ['ajuda'] }
  },
  termContext: 'Acme é a ferramenta de ajuda.',
  writingRules: ['Use frases curtas.'],
  model: {
    provider: 'opencode-go', // openai, anthropic, google/gemini, openrouter, groq, mistral
    model: 'glm-5',
    apiKey: process.env.MODEL_API_KEY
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

A chave do modelo fica só em memória. Nunca é guardada, registrada ou incluída em resultado algum.

## Saída

- `text`: resposta pronta e limpa, sem marcação crua, rota solta ou código.
- `links`: lista separada de `{ name, address }`, para a sua interface montar os links do seu jeito.
- `semResposta`: `true` quando o motor não encontrou resposta. Inclui `options` (palavras mais próximas, para o "por acaso você não estava se referindo a...?"), `topics` que o motor sabe responder, `nearbyQuestions` e `contact` como último recurso. Guardar a pergunta sem resposta para revisão é trabalho do sistema dono.
- `warnings`: avisos ao sistema, como termo do produto inconsistente entre contexto e base. O motor avisa; nunca reescreve o termo do dono.
- `error`: em falha do modelo, objeto padronizado `{ type: 'quota' | 'temporary' | 'configuration', retryable, ownerProblem, retryAfterSeconds? }`.

## Como ele decide

1. Resposta direta da base quando a pergunta é suficientemente parecida com uma guardada.
2. Trecho completo de documento respondendo sozinho.
3. Dois ou três itens que juntos respondem, entregues organizados, ainda sem modelo.
4. Modelo apenas para pergunta nova, escrita além do reconhecimento, explicação no nível da pessoa ou junção de temas que a base não junta.

O modelo interpreta a pergunta e o contexto fornecido e devolve a resposta. O motor junta as informações, faz a pergunta do modo correto, define quando o contexto anterior vai junto, recebe a resposta, limpa e entrega. Absoluto não se corrige na saída; previne-se na pergunta montada: responder só com o que está na base, nunca prometer além dela, nunca inventar limite, tela ou botão que não esteja literalmente na base.

## Testes

```bash
npm test
```

## Licença

MIT
