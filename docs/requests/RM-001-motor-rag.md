# RM-001 — ragmotor: motor de RAG leve

Especificação técnica. Decisões de Plínio em 22/12/2026, revisadas item a item.

## Natureza do pacote
- Pacote npm `ragmotor`, Node.js ESM, sem dependências de execução.
- Motor puro: não entrega base de conhecimento, não entrega painel, não guarda conversa nem perguntas. O sistema dono fornece a base, os termos do produto e a chave do modelo; o motor devolve a resposta pronta para quem exibe.
- Descrição do pacote: "Lightweight RAG engine that answers questions from a knowledge base provided by the host system: meaning-based search, tolerance for badly written questions, and direct answers from the base before calling the model."

## Entrada
- Base fornecida pelo sistema em memória: itens de pergunta e resposta e documentos soltos (título e texto livre). Documento solto é fatiado pelo motor em trechos por assunto, cada trecho com título e tema próprios; o sistema pode entregar já fatiado e o motor trata os dois casos igual.
- Termos do produto e sinônimos do dono, contexto de termos para o modelo e regras de redação do dono.
- Chave e identificação do modelo. O motor faz a chamada ao modelo e guarda a chave em memória, sem persistir nem registrar o valor.
- Modelos: principais provedores, incluindo OpenCode Go, por adaptador de provedor com interface única.

## Fluxo de resposta, nesta ordem
1. Normalização da pergunta: acento, abreviação expandida, palavras vazias removidas, sem corrigir a escrita da pessoa na resposta.
2. Busca por sentido: tema definido pela pergunta inteira; trecho pontuado pelo conjunto de palavras juntas, na ordem e próximas; pergunta da base pesa mais que a resposta; contexto anterior desempata tema ambíguo.
3. Resposta direta sem modelo: pergunta suficientemente parecida com pergunta da base devolve a resposta guardada; trecho completo de documento responde sozinho; dois ou três itens que juntos respondem são entregues organizados, ainda sem modelo.
4. Modelo apenas quando o motor não consegue responder sozinho: pergunta nova, mal escrita além do reconhecimento, explicação no nível da pessoa ou junção de temas que a base não junta.
5. Sem resposta: marca `semResposta` devolvida ao sistema, que guarda para revisão. A resposta ao visitante oferece tema que o motor sabe e pergunta vizinha que ele responde, com contato como último recurso. Havendo palavras semelhantes identificadas, a mensagem é: não foi capaz de encontrar uma resposta para a pergunta, seguida de "Por acaso você não estava se referindo a <palavra> ou <palavra>?", com as opções que mais se aproximaram.

## Palavras semelhantes e escrita errada
- O motor traz base geral de palavras semelhantes do português e as regras de semelhança; o dono acrescenta apenas os termos do produto.
- Camadas, nesta ordem: sinônimo do dono; semelhança de som e de letras comuns na mesma ordem, tolerando letra trocada, faltando, a mais e sílaba trocada em termo conhecido (ex.: "aidhande" e "andehandle" reconhecem AideHandle; "coneçao" reconhece conexão; "conetar" reconhece conectar); modelo entendendo a pergunta quando nada casou.
- Empate entre palavras próximas demais para decidir: devolver as opções que mais se aproximaram para quem exibe perguntar, sem chutar tema.

## Montagem do pedido ao modelo
- O modelo interpreta a pergunta e o contexto e devolve a resposta. O motor junta as informações, pergunta do modo correto e define quando o contexto anterior vai junto: últimas 3 ou 4 interações mais resumo curto de nível e tema, fornecidos por quem exibe, sem guardar conversa no servidor.
- Nível da resposta acompanha o nível da pergunta, lido do vocabulário e do tema; na dúvida, simples com porta aberta para aprofundar.
- Regras no pedido: responder só com o que está na base; não afirmar além da base, sem absoluto nem garantia; tela, botão ou passo só citado se estiver literalmente na base, senão descrever a ação sem inventar nome; termo técnico traduzido na hora, com analogia simples; link pelo nome da página, nunca rota crua.
- O motor não corrige contexto que veio errado nem altera termos do dono; pode detectar termo aparecendo de dois jeitos diferentes entre contexto e base e devolver aviso ao sistema.

## Saída
- Texto pronto e links separados (nome e endereço), para quem exibe montar do seu jeito.
- Saída sempre limpa: nenhuma marcação crua, código de bastidor ou formato quebrado chega ao visitante, incluindo asterisco, colchete e rota solta. Resposta termina a frase, sem truncamento.
- Erro padronizado por tipo, devolvido ao sistema: cota ou limite atingido, com tempo de espera quando o provedor informar; falha temporária do modelo, com indicação de tentar de novo; erro de configuração, como chave inválida, como problema do dono. Visitante nunca vê erro genérico nem detalhe interno.

## Testes
- Cobrir: resposta direta sem modelo, trecho fatiado respondendo sozinho, pergunta mal escrita reconhecida nas três camadas, empate devolvendo opções, sem resposta com sugestão de palavra, erro padronizado dos três tipos, saída sem marcação crua e aviso de termo inconsistente.
- Registrar a etapa em docs/changes/ com os testes executados.
