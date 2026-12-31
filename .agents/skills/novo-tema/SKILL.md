---
name: novo-tema
description: Cria ou muda um tema do CarryOne, um arquivo em themes/ com cores, contraste, tipografia, sons, efeitos e nome nos idiomas. Use ao criar um tema e ao ajustar a aparência ou os sons de um que já existe.
---

# Novo tema

Um tema é um arquivo JSON em `themes/`, e nada mais: o jogo e o teste o encontram sozinhos. O teste recusa valor impossível e contraste baixo, com o campo, o valor e o limite. O que ele não vê está marcado aqui como **a olho**.

## Definir

1. Escreva em uma frase a sensação do tema e o fundo, claro ou escuro, por exemplo "papel e caneta: claro, com serifa e quase sem som".
2. Confira se a frase cabe em cores, fontes, sons, intensidade dos efeitos e faixas atrás da conta. Textura, imagem, arquivo de fonte, animação nova ou regra do jogo não cabem: crie um card com a skill `cards` e siga só com o que cabe.

Pronto quando a frase está no card.

## Criar o arquivo

Copie `themes/mix.json` para `themes/<id>.json` e troque os valores, mantendo todos os campos. O `id` é igual ao nome do arquivo, em minúsculas, números e hífens. Para mudar um tema que já existe, edite o arquivo dele e siga as mesmas seções.

### Nome

Preencha `en` e `pt-BR`. O teste só cobra `en`; sem `pt-BR`, quem joga em português vê o nome em inglês (a olho).

### Cores

Sempre `#rrggbb`. Cada cor tem um papel:

| Papel | Onde aparece | Contraste mínimo |
| --- | --- | --- |
| `bg` | fundo da página | |
| `surface` | teclas e controles | |
| `text` | conta e textos | 4,5 sobre `bg` e `surface` |
| `muted` | texto secundário | 4,5 sobre `bg` |
| `hit`, `miss`, `rung`, `streak` | acerto, erro, degrau e sequência | 4,5 sobre `bg`; `rung` também é o anel de foco, com 3 sobre `surface` |
| `line` | linha da conta e bordas | 3 sobre `bg` |
| `ink` | texto em cima de uma cor viva | 4,5 sobre `line`, `text`, `hit`, `miss`, `rung` e `streak` |

Escolha nesta ordem, para não refazer:

1. `bg` e `text`, bem distantes. `surface` fica perto de `bg`.
2. `ink` do lado de `bg`: quase preto no tema escuro, quase branco no claro.
3. As outras cores, do lado de `text`. Quando `ink` é igual a `bg` ou mais extremo, a cor que passa de 4,5 sobre `bg` passa também com `ink`. Só `line` pede atenção: ela aceita 3 sobre `bg`, mas precisa de 4,5 com `ink`, então escolha-a já para 4,5. No tema claro, `line` e `muted` saem mais escuras do que parece natural: com `bg` `#fdf6e9`, `#a08a60` e `#6f7f80` foram recusadas, e `#7f6b45` e `#566869` passaram.

A olho: `hit` e `miss` têm matiz e claridade diferentes, porque verde e vermelho de mesma claridade se confundem para quem tem daltonismo.

### Tipografia

- `text` é a fonte dos textos, e `display`, a da conta, do título e dos destaques.
- `weight` é um número inteiro de 100 a 900: 400 é o normal e 700, o negrito.
- `family` é uma lista por ordem de preferência. O jogo não baixa fontes de fora: vale a primeira que existir no aparelho ou que vier com o jogo. Só Big Shoulders Display vem, de 100 a 900.
- A olho: termine cada lista com uma genérica, como `system-ui`, `sans-serif`, `serif` ou `monospace`, e ponha antes só fontes comuns em computador e celular. Prefira as que têm algarismos de mesma largura, para o placar não tremer, e de mesma altura, para a conta ficar alinhada: Georgia, por exemplo, desce o 3 e o 9.
- A olho: em `display`, use uma fonte estreita e de largura variável. Com uma larga, como Arial, o nome do jogo quebra no meio no Início do celular. Com uma de largura fixa, como Courier New, uma conta como 459 + 775 sai da tela.

### Sons

`hit` toca no acerto, `miss` no erro, `rung` ao subir de degrau e `record` no recorde. Cada um é uma lista de notas tocadas em sequência; `[]` é silêncio.

- Limites: 6 notas por som; cada nota com 20 a 250 ms, 100 a 4000 Hz e `gain` até 0,3.
- A olho: `square` e `sawtooth` soam mais altas que `sine` e `triangle` com o mesmo `gain`. A Mistura usa 0,08 em `square` e 0,16 em `triangle`.
- A olho: `hit` é o que mais se repete, então fica curto, com até uns 150 ms no total. `miss` é mais grave que `hit`, sem soar como castigo. `record` é o mais longo.

### Efeitos

`effectIntensity` vai de 0, só a troca de cor, a 1, a festa inteira. A Mistura usa 0,7. O jogo cuida de `prefers-reduced-motion`.

### Forma

Opcional. `shape` põe uma faixa atrás da conta e outra atrás da resposta, em telas a partir de 800 × 600. Sem o campo, a tela não tem faixas. O exemplo completo é `banded`, em `tests/themes.ts`.

- `tilts` lista as inclinações que a pessoa pode escolher, e a primeira vale antes da escolha: `deg4`, `deg10`, `frame` (números retos, bordas inclinadas) e `straight`. Com duas ou mais, as Configurações mostram "Ângulo". Ponha `deg4` primeiro e ofereça as quatro, a não ser que o card peça outra coisa. `straight` nunca sai, para quem se incomoda com a tela inclinada (a olho).
- `bands.question` e `bands.answer` têm `fill`, a cor da faixa, `text`, com 4,5 sobre `fill`, e `end`, a ponta, que não leva texto. Com `water`, a ponta da conta é também a placa do acerto muito rápido, e `ink` precisa de 4,5 sobre ela. Também com `water`, `muted`, `miss` e `rung` precisam de 4,5 sobre `surface`, porque os painéis ganham placas dessa cor (`docs/adr/0036-three-values-on-every-panel.md`).
- `stripe` é a listra do fundo, à direita. `text`, `muted`, `hit`, `miss` e `rung` passam sobre ela, com 4,5.

- `water` é opcional e põe água em movimento atrás de tudo: `top`, `middle` e `bottom` são o fundo, de cima para baixo, `tide` é o que enche a listra e `crest`, a espuma e as constantes. Nenhum texto fica sobre ela, então essas cores não têm contraste mínimo. Os textos ganham uma placa de `bg`. O exemplo completo é `themes/blue.json`, e `docs/adr/0026-the-water-never-touches-a-text.md` diz por quê.

Um tema com água segue `docs/visual-language.md`. Outra inclinação ou outro desenho muda o código, e `docs/adr/0025-a-theme-can-have-a-shape.md` diz por quê.

Pronto quando cada valor do arquivo foi escolhido para a frase do começo ou mantido da Mistura de propósito.

## Verificar

1. Rode `npx vitest run tests/theme.test.ts`. A falha aparece em "are all found and all valid", com uma entrada por problema:
   - `low_contrast`: `path` é a cor da frente, `background` o papel que está atrás, `ratio` o que deu e `limit` o que precisa. Afaste as duas cores em claridade, mudando a que não estraga outros pares.
   - Outro `reason`: o campo em `path` está fora do formato. O contraste só é medido depois que o formato inteiro está certo, então rode de novo.
2. Veja na tela. Rode `npm run dev` e escolha o tema em Sistema → Configurações → Imagem; a escolha fica guardada, e a troca vale na hora. Se o tema tem forma, repita em cada opção de "Ângulo". Olhe Início, run, Treino e resultado, no tamanho de computador e de celular. Uma fonte que falta no aparelho aparece trocada pela seguinte da lista, e cor sem uso na tela não aparece: anote as duas como não vistas.
3. Repasse cada item marcado "a olho".

O limite de contraste está certo e a cor é que muda: `src/ui/theme/format.ts` e o teste ficam como estão.

Pronto quando `npm run check` passa, `git status` mostra só o arquivo do tema e o card tem a frase, o que foi visto na tela e o que não deu para conferir, como sons sem ninguém para ouvir.

## Alinhar as bordas

Regra de Rafael, de 31/12/2026: o que fica junto alinha, a menos que haja um bom motivo para a diferença. Uma faixa embaixo de outra termina na mesma linha inclinada. Se a de cima tem ponta colorida, escolha a linha entre a faixa e a ponta ou o fim da ponta, e prefira a primeira. Números em lista terminam no mesmo lugar, também na linha escolhida. Uma diferença com motivo, como a dificuldade escolhida do Sprint, que sai para a direita, leva um comentário no CSS que diz qual é.
