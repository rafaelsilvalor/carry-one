---
name: nova-habilidade
description: Acrescenta ou muda um nível de conta do CarryOne, um skillTag como add_carry_2d, com gerador, testes e regras. Use ao criar um nível, ao abrir uma área nova, como a tabuada, e ao mudar quais contas um nível sorteia.
---

# Nova habilidade

Um nível é uma promessa: só saem contas que cabem na definição, e toda conta que cabe pode sair. O compilador cobra o gerador. O resto desta lista passa verde quando falta.

## Definir

1. Escreva a definição em uma frase que decida qualquer conta, com um exemplo e o caso da fronteira. Em `add_carry_2d`, a fronteira era 72 + 65, em que só a primeira coluna passa de 10.
2. Diga também a ordem dos números, se ela varia, e se o nível divide contas com um vizinho. `sub_borrow_round` fica dentro de `sub_borrow_3d`. Isso vai também para `docs/game-rules.md`.
3. Procure o nível na tabela "Níveis" de `docs/game-rules.md`. Nível que não está lá, ou definição que muda o sentido de um que está, só segue com o sim de Rafael, com data no "Registro" do card.
4. Conte por força bruta quantas contas cabem na definição. Precisam ser pelo menos duas: `questionList` nunca repete a conta anterior e, com uma só, não termina.

Pronto quando a frase, o total de contas e o sim, se preciso, estão no card.

## Testar primeiro

Os modelos estão em `tests/questionList.test.ts` e `tests/subtraction.test.ts`, e `sample` e `take`, em `tests/samples.ts`. O teste decide se a conta cabe por um **oráculo**: a definição escrita de novo, com aritmética simples sobre os números prontos, sem importar nada do gerador além de `questionList`.

1. **Só o que cabe:** em `sample(nível)`, confira `skillTag`, operador, tamanhos, resultado inteiro e maior que zero, e a promessa do nome.
2. **Tudo o que cabe:** percorra todos os números possíveis, separe com o oráculo e compare com o que `questionList` sorteou.
   - Até uns 10 mil casos, compare os conjuntos inteiros. Sorteie cerca de 20 vezes o total, e mais se algumas contas forem raras.
   - Acima disso, compare traços, como o par de algarismos de cada coluna. Inclua tudo o que o gerador escolhe à parte: um teste sem "quais colunas dão zero" ficou verde com 120 − 110 fora do jogo. Confira traços raros em separado, porque a combinação de todos quase nunca sai no sorteio.
3. **Lista fixa:** acrescente a linha do nível em "the lists of engine version", com as 4 primeiras contas da semente `carry-one`, depois que o gerador estiver pronto. Ponha um texto qualquer, rode o teste e copie o que ele recebeu; se o Vitest cortar a linha, imprima as 4 com `take`. Confira as 4 à mão.

Pronto quando os testes 1 e 2 existem e falham por falta do nível. O erro é `draws[skillTag] is not a function`: o Vitest não confere tipos.

## Gerar

1. Ponha o `skillTag` em `src/core/engine/question.ts` e o gerador no arquivo da área, como `addition.ts`. O nome do nível em palavras entra em `skill.<skillTag>`, em cada arquivo de `locales/`: sem ele, `npm run typecheck` falha.
2. Monte a conta a partir de parâmetros válidos ou da resposta: escolha só entre opções que já cabem. Sortear e descartar o que não serve esconde contas impossíveis e pode não terminar. `fromColumns`, em `columns.ts`, monta por coluna; a subtração é a soma que ela desfaz.
3. Área nova: ligue o gerador em `draws`, em `questionList.ts`. Conta de dois números entra por `operations(<área>, <operador>, <cálculo>)`; outra forma, como a sequência, devolve o conteúdo inteiro. Operador novo entra em `OperationPrompt` e em `src/storage/runFormat.ts`, pede a chave `prompt.<operador>` em cada arquivo de `locales/`, e precisa ser lido por `solve`, em `e2e/game.ts`.
4. Compare as listas fixas que já existiam. Nível novo não muda nenhuma, e `engineVersion` fica igual. Se uma mudou por querer e a versão atual já está na `main`, aumente `engineVersion` e atualize as listas; fora da `main`, atualize só as listas. Se mudou sem querer, corrija o gerador.

Pronto quando todos os testes passam.

## Provar que o teste falha

Provoque dois defeitos no gerador, um de cada vez, e desfaça cada um:

1. Tire uma fatia pequena de contas válidas, a mais rara que você achar, ou uma conta só se todas saem por igual. O teste 2 precisa ficar vermelho.
2. Deixe passar uma conta de fora da definição. O teste 1 precisa ficar vermelho; outros podem ficar também.

Ficou verde? O defeito está no teste: corrija e repita. Pronto quando os dois defeitos e o teste que pegou cada um estão anotados no card.

## Registrar

1. Em `docs/game-rules.md`, ponha o nível e o exemplo na tabela e, se o nome não bastar, a definição no texto acima dela.
2. Se a fronteira teve mais de uma resposta razoável, escreva a escolha em `docs/adr/`, com os totais de contas de cada opção.
3. Diga no card que o nível ainda não aparece em nenhuma run. Pôr em um degrau é mudança de cenário, com pontos e tempo que pedem o sim de Rafael: faça em outro card, com a skill `regras-do-jogo`. A versão nova do cenário ganha uma linha nova em `published`, em `tests/scenarioFingerprint.test.ts`; as antigas ficam como estão.

Pronto quando `npm run check` passa.
