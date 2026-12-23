<p align="center">
  <img src="docs/assets/logo.webp" alt="ragmotor" width="520">
</p>

<p align="center"><strong>Resposta da base primeiro. Modelo só quando precisa.</strong></p>

<p align="center"><a href="README.md">Read in English</a></p>

Motor de RAG leve que responde perguntas a partir de uma base de conhecimento fornecida pelo sistema dono: busca por sentido, tolerância a pergunta mal escrita e resposta direta da base antes de chamar o modelo.

![Banner do ragmotor](docs/assets/banner.webp)

## Por que ragmotor

A maioria das perguntas de FAQ não precisa de modelo de IA. Precisa da resposta certa da base, rápido e sem custo. O ragmotor é um motor puro: não entrega base de conhecimento, não entrega painel e não guarda conversa. O seu sistema fornece a base, os termos do produto e a chave do modelo. O motor busca, decide, chama o modelo só quando precisa, limpa a saída e devolve a resposta pronta.

- **Resposta direta primeiro.** Pergunta suficientemente parecida com a base é respondida localmente, sem chamada ao modelo, sem custo e sem gastar cota.
- **Ranking BM25F.** Busca determinística ponderada por campo, com stemming leve de português, sinônimos do dono e aliases/palavras-chave por item. Sem banco de vetores, sem embeddings, sem dependências de execução.
- **Decisão por margem.** Rank alto sozinho não basta: resposta direta exige força de evidência e margem clara sobre itens concorrentes, para manter rara a resposta direta errada.
- **Documentos também.** Documento solto é fatiado em trechos por assunto pelo motor. Trecho completo responde sozinho; trecho parcial ou pergunta de dois temas é juntado localmente ou vai ao modelo.
- **Pergunta mal escrita funciona.** Sinônimo do dono, semelhança de som e de letras e, por fim, o modelo entendendo a pergunta. Termo do produto escrito errado é reconhecido sem corrigir a escrita da pessoa.
- **Saída limpa.** Texto pronto e links separados. Nada de marcação crua, rota solta ou frase cortada chegando ao visitante.
- **Erro padronizado.** Cota, falha temporária e problema de configuração voltam tipados, para o visitante nunca ver erro genérico nem detalhe interno.
- **Modelo só quando a evidência local não basta.** O modelo recebe evidência limitada, sem duplicatas e ordenada por rank, nunca a base inteira.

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
      {
        id: 'conectar-conta',
        question: 'Como conectar a conta?',
        aliases: ['Como vincular a conta?', 'Onde coloco a chave?'],
        keywords: ['conexão', 'chave', 'vincular'],
        answer: 'Acesse Configurações e clique em Conectar conta.',
        topic: 'conexão'
      }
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
  },
  retrieval: {
    debug: false
  }
});

const result = await motor.ask('como conetar a conta?', {
  context: {
    interactions: [{ question: 'Pergunta anterior', answer: 'Resposta anterior' }],
    summary: { level: 'simples', topic: 'conta' }
  }
});

// { ok: true, semResposta: false, text, links: [{ name, address }], source: 'direct' | 'model' | 'none', ... }

// Troca a base de forma atômica quando o novo conteúdo estiver pronto:
motor.updateBase({ qa: [], documents: [] });
```

A chave do modelo fica só em memória. Nunca é guardada, registrada ou incluída em resultado algum.

## Saída

- `text`: resposta pronta e limpa, sem marcação crua, rota solta ou código.
- `links`: lista separada de `{ name, address }`, para a sua interface montar os links do seu jeito.
- `semResposta`: `true` quando o motor não encontrou resposta. Inclui `options` (palavras mais próximas, para o "por acaso você não estava se referindo a...?"), `topics` que o motor sabe responder, `nearbyQuestions` e `contact` como último recurso. Guardar a pergunta sem resposta para revisão é trabalho do sistema dono.
- `warnings`: avisos ao sistema, como termo do produto inconsistente entre contexto e base. O motor avisa; nunca reescreve o termo do dono.
- `error`: em falha do modelo, objeto padronizado `{ type: 'quota' | 'temporary' | 'configuration', retryable, ownerProblem, retryAfterSeconds? }`.
- `diagnostics`: presente só com `retrieval.debug: true`; mostra rota, ids/scores dos principais candidatos, cobertura ponderada, margem e tipos de termo casado, sem texto da base nem chave do modelo.

## Como ele decide

1. Pergunta guardada exata ou alias exato.
2. Resposta direta da base com força de evidência e margem sobre itens concorrentes.
3. Trecho completo de documento respondendo sozinho.
4. Dois ou três itens que contribuem e juntos respondem, entregues organizados, ainda sem modelo.
5. Modelo apenas quando a evidência local não basta, com evidência limitada, sem duplicatas e ordenada por rank.
6. Resultado sem resposta com `semResposta: true`.

O modelo interpreta a pergunta e o contexto fornecido e devolve a resposta. O motor junta as informações, faz a pergunta do modo correto, define quando o contexto anterior vai junto, recebe a resposta, limpa e entrega. Absoluto não se corrige na saída; previne-se na pergunta montada: responder só com o que está na base, nunca prometer além dela, nunca inventar limite, tela ou botão que não esteja literalmente na base.

## Documentação

Comece pelo **[guia completo](docs/guide/README.md)** (em inglês) para integração, busca, decisões, provedores, padrões de hospedagem, avaliação, referência da API, solução de problemas, segurança, migração e FAQ.

- [Índice do guia](docs/guide/README.md)
- [01 — Primeiros passos](docs/guide/01-getting-started.md)
- [02 — Base de conhecimento](docs/guide/02-knowledge-base.md)
- [03 — Reconhecimento e busca](docs/guide/03-recognition-and-retrieval.md)
- [04 — Respostas diretas e decisões](docs/guide/04-direct-answers-and-decisions.md)
- [05 — Provedores de modelo](docs/guide/05-model-providers.md)
- [06 — Integração no sistema dono](docs/guide/06-host-integration.md)
- [07 — Avaliação e ajuste](docs/guide/07-evaluation-and-tuning.md)
- [08 — Referência da API](docs/guide/08-api-reference.md)
- [09 — Erros e solução de problemas](docs/guide/09-errors-and-troubleshooting.md)
- [10 — Segurança e privacidade](docs/guide/10-security-and-privacy.md)
- [11 — Migração e versionamento](docs/guide/11-migration-and-versioning.md)
- [12 — FAQ](docs/guide/12-faq.md)
- [Controle do projeto](docs/README.md) (em inglês)

## Testes e avaliação

```bash
npm test
npm run evaluate
```

## Licença

MIT
