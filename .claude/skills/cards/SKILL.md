---
name: cards
description: Conduz o trabalho do CarryOne por cards. Use ao começar qualquer tarefa do projeto, ao criar, assumir, passar adiante ou fechar um card CO-NNN, e ao perguntar qual é o próximo passo.
---

# Cards

Trabalhe sempre a partir da pasta `carry-one`, com os comandos escritos como estão aqui. As permissões dos agentes foram feitas para essa forma.

O card manda no trabalho: ele diz o que fazer, qual skill usar em cada passo e quando está pronto. Os cards ficam em `../carry-one-cards`. Sem acesso a essa pasta, pare e avise.

## Escolher

1. Atualize os dois repositórios: `git pull` e `git -C ../carry-one-cards pull`.
2. Leia `../carry-one-cards/BOARD.md` e pegue o primeiro card `ready` da frente em que o trabalho está, ou o que a pessoa pediu. As frentes são `design`, `interface`, `code` e `project`, nesta ordem, e a sessão fica em uma só: o que aparecer de outra vira card.
3. Abra o card e cada card em `depends_on`. Todos precisam estar em `done`, ou em `review` quando só falta Rafael olhar.
4. Se `needs_ok` for `true`, procure em "Registro" o sim de Rafael com data. Sem ele, pergunte e espere.

Pronto quando você consegue dizer em uma frase o que o card entrega.

## Assumir

1. Mude `status` para `doing`, preencha `owner` e `updated`, rode `npm --prefix ../carry-one-cards run board` e envie: `git -C ../carry-one-cards add -A`, `git -C ../carry-one-cards commit -m "<mensagem>"` e `git -C ../carry-one-cards push`.
2. Se o push falhar porque outro agente mudou o card, atualize e escolha outro. Nunca force.
3. Abra o registro: `node ../carry-one-cards/tools/record.mjs start CO-NNN --agent <agente> --model <modelo> --effort <esforço>`. Escreva `desconhecido` no que você não souber. Se o código está em outra pasta, como a de um worktree, ponha `CARRY_ONE_DIR=<pasta>` antes de cada comando do `record.mjs`.

Pronto quando o push passou e o registro existe.

## Seguir os passos

O campo `steps` lista os passos na ordem, no formato `passo:skill+skill`. Para cada um:

1. Abra `.agents/skills/<skill>/SKILL.md` e siga o que está lá. Leia o arquivo mesmo que a skill não apareça na sua lista: algumas só aceitam uso manual.
2. Faça o passo até o critério de pronto da própria skill.
3. Anote uma linha em "Registro" no card: o passo, o que saiu dele e o commit.

| Passo | O que produz |
| --- | --- |
| `spec` | a dúvida resolvida e escrita em `../carry-one-cards/specs/` |
| `design` | a forma do módulo ou da tela, antes do código |
| `build` | código e testes |
| `rules` | cenário novo ou ajustado, com simulação |
| `review` | a revisão da mudança contra o card e os padrões |
| `write` | texto: decisão, glossário, skill ou documentação |
| `measure` | números de um experimento ou de uma simulação |

Se um passo não serve para o card, escreva o motivo em "Registro" em vez de pular em silêncio.

**A garantia é o teste, não a skill.** Antes de sair de `build` e de `review`, rode `npm run check` e cole o resultado em "Registro". Cada vez que ele falhar, conte: o número vai no registro.

## Fechar

1. Confira os critérios de aceite um a um e marque só o que você viu funcionar.
2. Rode `node ../carry-one-cards/tools/record.mjs finish CO-NNN --result done --failed-checks <n> --human-fixes <n>`.
3. Mude `status` para `review` quando houver algo que Rafael vê ou decide, e para `done` nos outros casos.
4. Preencha "Próximo passo", rode `npm --prefix ../carry-one-cards run board`, que reescreve as tabelas de `BOARD.md`, e acrescente uma linha em `journal/AAAA-MM-DD.md`.
5. Faça commit nos dois repositórios e push no `carry-one-cards`. O push do `carry-one` publica: peça o sim, e siga com o próximo passo enquanto ele não vem.

## Passar adiante

Parou no meio? Rode o `finish` com `--result stopped`, volte `status` para `ready`, limpe `owner` e escreva em "Próximo passo" uma frase que outro agente siga sem perguntar. Diga também:

- o que você tentou e não funcionou;
- o último commit, o branch e a pasta, porque trabalho não enviado só existe nela;
- o que ainda não foi testado.

Depois rode o mesmo `run board`, atualize `journal/`, e envie o `carry-one-cards`.

## Achou um defeito em um card já fechado

Crie um card para a correção e rode `node ../carry-one-cards/tools/record.mjs defect CO-NNN --note "<o que quebrou>"` no card de origem. É assim que se descobre, depois, o que funcionou de verdade.

## Criar um card

Copie `TEMPLATE.md`, use o próximo número livre e escreva critérios que alguém confira com um teste, um comando ou um olhar. Um card cabe em uma sessão de trabalho. Escolha em `track` a frente e em `steps` a skill de cada passo. Um card com duas frentes vira dois.
