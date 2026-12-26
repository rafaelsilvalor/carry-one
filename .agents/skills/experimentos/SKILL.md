---
name: experimentos
description: Compara duas formas de trabalhar no CarryOne com evals, como com e sem uma skill, com e sem RAG, ou dois agentes. Use quando a pergunta for se uma ideia funciona melhor que outra.
---

# Experimentos

Um experimento responde a uma pergunta com tarefas iguais para todos os lados. Fichas, tarefas e resultados ficam em `../carry-one-cards`.

## Planejar

1. Copie `experiments/TEMPLATE.md` para `experiments/EXP-NNN-<slug>.md`.
2. Escreva a hipótese de um jeito que possa dar errado: "com RAG, a T03 passa mais vezes".
3. Defina as variantes. Só uma coisa muda entre elas; agente, modelo e esforço ficam iguais.
4. Escolha as tarefas de `evals/tasks/` e quantas repetições. O mínimo é 5 por tarefa e variante.
5. Escreva antes de rodar qual resultado faria adotar, descartar ou repetir a ideia.

Pronto quando Rafael disse sim para a ficha, porque cada tentativa gasta uso do plano dele.

## Rodar

1. `node ../carry-one-cards/tools/eval.mjs prepare T01 --experiment EXP-001 --variant A` cria uma pasta limpa, com o jogo na versão fixa e sem acesso aos testes escondidos.
2. Abra uma sessão nova do agente nessa pasta e cole o `PROMPT.md`. Não ajude nem corrija.
3. Quando o agente disser que terminou, rode `node ../carry-one-cards/tools/eval.mjs grade <pasta> --agent <agente> --model <modelo> --effort <esforço> --minutes <n>`.
4. Alterne as variantes: A, B, A, B. Assim, uma mudança no serviço no meio do dia pesa igual nos dois lados.

Uma tentativa que caiu por erro de conexão não conta como falha. Repita e anote.

## Concluir

1. Rode `node ../carry-one-cards/tools/report.mjs --experiment EXP-001`.
2. Copie a tabela para a ficha e escreva a decisão, mesmo que seja "não deu para saber".
3. Releia as tentativas que falharam. O motivo ensina mais que a contagem.

Resultados pequenos enganam. O `report.mjs` mostra a chance de a diferença ser só sorte; com mais de 5%, trate como empate.
