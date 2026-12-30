# CarryOne

**Português** · [English](#english)

Jogo web de cálculo mental. Você joga runs, soma pontos com velocidade e sequência, e sobe de nível. As regras ficam em arquivos que qualquer pessoa pode copiar e ajustar.

**Situação:** a base do projeto está pronta, e o jogo ainda não. A próxima etapa é a Escalada com soma e subtração.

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
- [Vocabulário](GLOSSARY.md)
- [Decisões, com exemplos](docs/adr/)
- [Regras para agentes de IA](AGENTS.md)

Depois da primeira visita, o jogo abre sem internet, e dá para instalar pelo navegador. Seus dados de treino ficam só no seu aparelho.

---

## English

A mental math web game. You play runs, score with speed and streaks, and climb through the levels. The rules live in plain data files that anyone can copy and adjust.

**Status:** the project base is ready, the game is not. Next comes the Climb run with addition and subtraction.

You need Node 22.13 or newer.

```bash
npm install
npm run dev
npm run check
```

`npm run e2e` plays the game in a browser. Run `npx playwright install chromium` once before it.

Code and commits are in English. The rules, the glossary and the decision records are in Brazilian Portuguese. After the first visit the game opens without a network, and the browser can install it. Your training data stays on your device.

## License

[MIT](LICENSE). The bundled agent skills keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
