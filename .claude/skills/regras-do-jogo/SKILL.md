---
name: regras-do-jogo
description: Cria ou muda cenários do CarryOne, os arquivos em scenarios/ com pontos, degraus, fim da run e adaptação. Use ao ajustar pontuação, dificuldade, velocidade ou sequência, e ao criar um cenário.
---

# Regras do jogo

Uma regra muda no cenário, nunca no código. O significado de cada campo está em `docs/game-rules.md`.

## Antes

1. Diga em uma frase o que deve mudar para quem joga, por exemplo "errar uma vez não pode custar metade do placar".
2. Veja se o formato já aceita a mudança. Se ela pede um tipo de regra que não existe, pare e crie um card com a skill `cards`.
3. Se `docs/game-rules.md` descreve uma regra que mudaria de sentido, pergunte a Rafael. Trocar um número dentro da mesma regra não precisa.

## Mudar um cenário

1. Rode `npm run simulate -- <id>` e guarde a tabela de antes.
2. Edite só o arquivo em `scenarios/` e aumente `version` em 1.
3. Rode de novo e compare antes e depois na mesma tabela.
4. Confira três pontos: quem corre e acerta 80% rende menos que quem vai devagar e acerta 90%; cada degrau vale mais que o anterior; o topo é alcançável por quem acerta 97%.
5. Registre a decisão em `docs/adr/`, com a tabela.

Pronto quando a frase do começo é verdade na tabela de depois, e `npm run check` passa.

## Criar um cenário

1. Parta do mais parecido com `"extends": "<id>@<versão>"` e troque só o que muda. Listas herdadas são trocadas inteiras.
2. Preencha `id`, `version: 1`, autor, dificuldade, e nome e descrição em `pt-BR` e `en`.
3. Rode a simulação e os três pontos acima.

Recordes de versões diferentes não se comparam. Por isso, junte vários ajustes em uma versão só, em vez de gastar uma versão por número.

Enquanto `npm run simulate` não existir, faça a conta à mão com os exemplos de `docs/game-rules.md` e diga no card que a simulação ficou pendente.
