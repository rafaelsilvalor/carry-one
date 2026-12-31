# Como criar um cenário

**Português** · [English](#english)

Um cenário é um arquivo com todas as regras de uma run: contas, pontos, tempos e fim. Ele só tem dados, e o jogo confere tudo antes de usar. Aqui você cria um Sprint só de tabuada, na sua cópia do jogo.

Você precisa do Git e do Node 22.13 ou mais novo.

## 1. Abra a sua cópia

```bash
git clone https://github.com/rafaelsilvalor/carry-one.git
cd carry-one
npm install
npm run dev
```

O terminal mostra um endereço, como `http://localhost:5173/`. Abra-o e deixe o comando rodando.

## 2. Crie o arquivo

Salve isto em `scenarios/sprint-tables.json`:

```json
{
  "schema": 1,
  "id": "sprint-tables",
  "version": 1,
  "extends": "sprint-light@1",
  "author": "Ana",
  "name": { "pt-BR": "Só tabuada", "en": "Times tables" },
  "description": { "pt-BR": "Dois minutos de tabuada.", "en": "Two minutes of times tables." },
  "difficulty": 2,
  "levels": [
    { "skill": "mul_table_2_5", "points": 30, "refMs": 3000 },
    { "skill": "mul_table_6_9", "points": 50, "refMs": 4500 },
    { "skill": "mul_table_10_12", "points": 50, "refMs": 4500 }
  ]
}
```

| Campo | O que é |
| --- | --- |
| `id` | o nome do cenário no código, diferente de todos os outros |
| `version` | começa em 1 e sobe quando você muda uma regra |
| `extends` | o cenário de onde vem tudo o que você não escreveu, com a versão dele. Aqui: 2 minutos, velocidade, sequência e bônus. Uma lista, como `levels`, troca a outra inteira |
| `name`, `description` | os textos da tela. O inglês é obrigatório |
| `difficulty` | a ordem na tela, da menor para a maior |
| `skill` | o tipo de conta. A lista está em [Níveis](game-rules.md#níveis) |
| `points` | os pontos de um acerto, antes da velocidade e da sequência |
| `refMs` | o tempo de referência, em milésimos de segundo. Responder na metade dele dá ×1,5 |

Para uma Escalada, parta de `"extends": "climb-add-sub@1"` e escreva `rungs`, a lista de degraus, no lugar de `levels`. O arquivo `scenarios/climb-all-areas.json` é um exemplo.

## 3. Jogue

Recarregue a página e escolha **Sprint**. "Só tabuada" aparece entre as dificuldades.

**Não apareceu?** O jogo recusou o arquivo e seguiu sem ele. Pare o jogo com Ctrl+C, ou abra outro terminal, e rode o comando do passo 4: ele diz o campo e o motivo. Com `mul_table_6` no lugar de `mul_table_6_9`, a resposta é esta, com a lista do que vale em `limit`:

```text
{"scenarioId":"sprint-tables","path":"levels[1].skill","reason":"not_allowed","value":"mul_table_6","limit":[...]}
```

Se a página inteira falhar, ou o comando mostrar `SyntaxError`, há um erro de escrita no JSON, como uma vírgula a mais.

## 4. Veja se está equilibrado

```bash
npm run simulate -- sprint-tables
```

Jogadores inventados jogam mil vezes, e a tabela mostra os pontos de cada um. As linhas `PASS` do fim conferem, por exemplo, se acertar mais vale mais do que correr. Se uma delas disser `FAIL`, ajuste `points` e `refMs`.

## 5. Ajuste

Mude um número, aumente `version` em 1 e simule de novo. Recordes de versões diferentes não se comparam, então junte vários ajustes em uma versão só.

## 6. Só para enviar ao projeto

O projeto guarda a impressão digital das regras publicadas, para ninguém mudá-las sem subir a versão. Ela é o código depois do nome, na primeira linha da simulação:

```text
sprint-tables@1 c18552196420ccaa, 1000 runs per player, seed "simulate"
```

Acrescente uma linha com ela à lista `published`, em `tests/scenarioFingerprint.test.ts`, e rode `npm run check`:

```ts
{ id: 'sprint-tables', version: 1, fingerprint: 'c18552196420ccaa' },
```

---

## English

A scenario is one file with all the rules of a run: questions, points, times and ending. It is only data, and the game checks it before using it. Here you make a Sprint of times tables, in your own copy of the game. You need Git and Node 22.13 or newer.

1. **Open your copy.** Run the commands of [step 1](#1-abra-a-sua-cópia), open the address the terminal shows, and leave it running.
2. **Create the file.** Save the JSON of [step 2](#2-crie-o-arquivo) as `scenarios/sprint-tables.json`.
   - `extends` brings everything you did not write from another scenario, at a fixed version. A list, such as `levels`, replaces the other one whole.
   - `skill` is the kind of question. [This table](game-rules.md#níveis) has each one with an example.
   - `points` is what a right answer is worth before speed and streak. `refMs` is the reference time in milliseconds: answering in half of it gives ×1.5.
   - `difficulty` is the order on the screen, and `name` and `description` need at least `en`.
   - For a Climb, start from `"extends": "climb-add-sub@1"` and write `rungs`, as in `scenarios/climb-all-areas.json`.
3. **Play.** Reload the page and choose **Sprint**. "Times tables" is among the difficulties. If it is not, the game refused the file: the command of the next step tells the field and the reason. If the whole page fails, or the command shows `SyntaxError`, the JSON has a typo, such as an extra comma.
4. **Check the balance** with `npm run simulate -- sprint-tables`. Made-up players play a thousand times each. If a line at the end says `FAIL`, adjust `points` and `refMs`.
5. **Adjust.** After changing a rule, raise `version` by 1. Records of different versions are not compared.
6. **Only to send it to the project:** add the fingerprint, the code in the first line of the simulation, to `published` in `tests/scenarioFingerprint.test.ts`, and run `npm run check`.
