# CarryOne

**Português** · [English](#english)

Jogo de cálculo mental no navegador. Você joga runs, soma pontos com velocidade e sequência, e treina até acertar 90% de cada tipo de conta sem papel.

### [▶ Jogar agora](https://rafaelsilvalor.github.io/carry-one/)

De graça, sem cadastro, no computador e no celular.

![Um Sprint no tema Azul: a conta 45 + 66, a resposta 111 sendo digitada, a sequência, o tempo e os pontos](docs/images/sprint.png)

## O que dá para fazer

- **Escalada:** comece fácil e suba de degrau em degrau, até o terceiro erro ou o topo. Há uma de soma e subtração e uma com todas as áreas.
- **Sprint:** 2 minutos contra o relógio, em três dificuldades.
- **Treino:** 10 minutos no seu ponto fraco. O que você errou volta em outros dias, e cada erro vem com um atalho para aquela conta. Um teste inicial encontra o seu nível.
- **Evolução:** veja os níveis que você domina, se está mais rápido e os seus recordes.
- **27 níveis de conta:** de 7 + 5 a 43 × 27, com soma, subtração, tabuada, multiplicação, divisão e sequências.
- **Como um jogo:** ande pelas telas com setas, WASD, controle, mouse ou toque. Com um controle, responda com um botão por número ou como em um soroban, nas duas mãos.
- **Do seu jeito:** dois temas, som, música, movimento, português e inglês.
- **Sem internet:** depois da primeira visita, o jogo abre sem rede, e dá para instalar pelo navegador.

## Seus dados

As runs, os recordes e o nível ficam só no navegador em que você joga. Nada vai para um servidor. Por isso, limpar os dados do site apaga tudo: exporte o histórico de vez em quando.

Para levar o histórico a outro aparelho:

1. No menu, abra **Sistema → Histórico** e aperte **Exportar histórico**.
2. Mande o arquivo, que termina em `.carryone.json`, para o outro aparelho.
3. Lá, abra o jogo e, no mesmo lugar, aperte **Importar histórico**.

A importação só acrescenta: nada do que já estava no outro aparelho se perde. As suas escolhas de tema, som e idioma não vão no arquivo.

## Crie suas regras

As regras de cada run ficam em um arquivo de dados, que qualquer pessoa pode copiar e ajustar. O passo a passo está em [Como criar um cenário](docs/create-a-scenario.md).

## Como rodar

Precisa do Node 22.13 ou mais novo.

```bash
npm install
npm run dev
npm run check
```

O `check` confere tipos, lint, testes e as skills. O `npm run e2e` joga no navegador, e pede antes, uma vez, `npx playwright install chromium`.

## Onde ler

- [Regras do jogo](docs/game-rules.md)
- [Como criar um cenário](docs/create-a-scenario.md)
- [Vocabulário](GLOSSARY.md)
- [Decisões, com exemplos](docs/adr/)
- [Regras para agentes de IA](AGENTS.md)

---

## English

A mental math game for the browser. You play runs, score with speed and streaks, and train until you get 90% of each kind of question right without paper.

### [▶ Play now](https://rafaelsilvalor.github.io/carry-one/)

Free, no account, on computers and phones. The picture above is a Sprint in the Blue theme.

### What you can do

- **Climb:** start easy and go up rung by rung until your third mistake or the top. One has addition and subtraction, the other has every area.
- **Sprint:** 2 minutes against the clock, in three difficulties.
- **Training:** 10 minutes on your weak point. What you missed comes back on other days, and each mistake comes with a shortcut for that question. A placement test finds your level.
- **Progress:** see the levels you have mastered, whether you are getting faster, and your records.
- **27 levels of questions:** from 7 + 5 to 43 × 27, with addition, subtraction, times tables, multiplication, division and chains.
- **Like a game:** go through the screens with the arrows, WASD, a gamepad, the mouse or touch. With a gamepad, answer with a button for each number or as on a soroban, with both hands.
- **Your way:** two themes, sound, music, motion, Portuguese and English.
- **Offline:** after the first visit the game opens without a network, and the browser can install it.

### Your data

Runs, records and your level stay only in the browser you play in. Nothing goes to a server. So clearing the site data erases everything: export your history now and then.

To take your history to another device:

1. In the menu, open **System → History** and press **Export history**.
2. Send the file, which ends in `.carryone.json`, to the other device.
3. There, open the game and, in the same place, press **Import history**.

Importing only adds: nothing that was already on the other device is lost. Your choices of theme, sound and language are not in the file.

### Make your own rules

The rules of each run live in a plain data file that anyone can copy and adjust. [How to create a scenario](docs/create-a-scenario.md#english) shows each step.

### Run it yourself

You need Node 22.13 or newer.

```bash
npm install
npm run dev
npm run check
```

`npm run e2e` plays the game in a browser. Run `npx playwright install chromium` once before it.

Code and commits are in English. The rules, the glossary and the decision records are in Brazilian Portuguese.

## License

[MIT](LICENSE). The fonts, the music and the libraries in the game, and the agent skills in this repository, keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
