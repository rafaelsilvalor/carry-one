# AGENTS.md: CarryOne

CarryOne é um jogo web de cálculo mental. Serve primeiro para Rafael treinar matemática até níveis altos, e depois para ele estudar o próprio código. Meta por habilidade: 90% de acerto, sem papel, em um tempo que vai baixando.

Este arquivo vale para Claude Code, Codex e Antigravity. Não crie `CLAUDE.md`, `CLAUDE.local.md` nem `GEMINI.md`: com um `CLAUDE.md` na pasta, o Claude Code deixa de ler este arquivo (ele lê `AGENTS.md` a partir da versão 2.1.277).

## Antes de começar

O trabalho é guiado por skills, e a skill `cards` conduz as outras. Em qualquer tarefa, abra primeiro `.agents/skills/cards/SKILL.md` e siga.

1. O trabalho fica em cards no repositório privado `carry-one-cards`, clonado ao lado deste (`../carry-one-cards`). Se você não tem acesso a ele, pare e avise.
2. Cada card diz a skill de cada passo no campo `steps`. Leia o arquivo da skill antes de fazer o passo.
3. Card com `needs_ok: true` só começa depois do sim de Rafael.
4. A skill orienta, mas quem garante é o teste: nada fica pronto sem `npm run check` passando.
5. Toda execução de card abre e fecha um registro, para dar para comparar depois o que funcionou.

## Idiomas

- Código, nomes, comentários, commits e chaves de JSON: inglês.
- Conversa, cards, decisões, glossário e skills próprias: português do Brasil. As palavras certas estão em `GLOSSARY.md`.
- README: português e inglês.
- Jogo: português e inglês desde o começo, aberto a outros idiomas.

## Base técnica

TypeScript com `strict: true` e sem `any`, React, Vite, Zod, IndexedDB, Vitest, Playwright, GitHub Pages. Licença MIT.

Comandos (o `e2e` usa o Chromium do Playwright; em máquina nova, rode antes `npx playwright install chromium`):

| Comando | O que faz |
| --- | --- |
| `npm run dev` | abre o jogo local |
| `npm run check` | tipos, lint, testes e cópias das skills |
| `npm run e2e` | testes no navegador |
| `npm run simulate` | simula jogadores com um cenário |

## Camadas

| Pasta | Conteúdo | Não pode |
| --- | --- | --- |
| `src/core/engine/` | sorteio com semente, geradores, runs, adaptação, revisão, pontos | importar React, DOM, `storage` ou `ui` |
| `src/core/scenario/` | formato, herança e validação dos cenários | executar código vindo de um cenário |
| `src/core/validators/` | conferir a resposta e inferir `errorType` | conhecer a tela |
| `src/core/telemetry/` | tipos e agregados de `latencyMs`, `isCorrect`, `skillTag` | gravar dados |
| `src/storage/` | IndexedDB, exportar e importar JSON; `localStorage` só para preferências lidas antes da primeira tela | conter regra do jogo |
| `src/ui/` | telas, teclado, sons, leitura dos temas | calcular pontos ou níveis |
| `scenarios/`, `themes/`, `locales/` | só arquivos JSON | conter código |
| `offline/` | a cópia do jogo que abre sem internet, e o passo do build que a escreve (`docs/adr/0033`) | mexer nas runs |
| `docs/adr/` | decisões explicadas | |

O núcleo nunca lê o relógio nem sorteia sozinho: tempo e semente entram como parâmetro. O lint barra importações proibidas.

## Contratos do núcleo

- `skillTag` é granular e identifica um nível: `add_carry_2d`, `sub_borrow_round`, `mul_near_base_2d`, `chain_3step`. No futuro, `alg_linear_2step`, `phys_ohm_law`.
- `Question` separa `prompt` (o que aparece) de `answerSpec` (o que é certo). `prompt` tem um `kind`, para aceitar fórmula ou gráfico depois.
- `answerSpec` começa só com `exact_number`. `approx_number`, `number_set` e `choice` entram quando uma habilidade precisar.
- Geradores constroem a conta a partir de parâmetros válidos ou da resposta. Resultado sempre inteiro e maior que zero; divisão sempre exata.
- O núcleo não devolve texto: devolve uma chave de tradução e os valores.
- Não mude um contrato público de `src/core/` sem atualizar tipos e testes no mesmo commit.

## Regras do jogo são dados

- O que cada regra significa está em `docs/game-rules.md`. Rafael fechou essas regras em 26/12/2026: mudar o sentido de uma delas pede o sim dele.
- Pontos, níveis, fim da run e adaptação vêm do cenário em `scenarios/`. Nenhum desses números fica no código.
- Um cenário só tem dados. Tem `id`, `version`, autor, nome, descrição e dificuldade, e pode herdar de outro com a versão fixa (`"extends": "climb-add-sub@1"`).
- Valor impossível é recusado, com a mensagem dizendo o campo e o motivo.
- Mudou uma regra: aumente `version`, rode `npm run simulate` antes e depois, e registre a decisão.
- Cada recorde guarda cenário, versão, impressão digital das regras, versão do motor e semente. Recordes de versões diferentes não se comparam.
- Pontos e maestria são separados: pontos medem uma run, maestria mede o domínio de um nível. Um nunca entra na conta do outro.
- Tempo de referência (do cenário, igual para todos) dá os pontos. Tempo-alvo (pessoal, do Treino) mede a maestria. Não misture os dois.
- Só o Treino se adapta ao jogador. Na mesma versão e semente, a Escalada e o Sprint dão as mesmas contas a qualquer pessoa.

## Textos, traduções e temas

- Nenhum texto de tela no código: tudo em `locales/<idioma>.json`. Idioma novo é um arquivo novo, sem mudar código.
- Nome e descrição de cenários e temas também são traduzíveis: `{ "pt-BR": "...", "en": "..." }`. Se faltar o idioma, usa o inglês.
- Formate números com `Intl.NumberFormat`, nunca à mão.
- Tema muda cores, tipografia, sons, intensidade dos efeitos e faixas (`docs/adr/0025`), nunca regras. O padrão é a Mistura, escura e de alto contraste, e na primeira visita em um computador é o Azul (`docs/adr/0027`).
- Use `tabular-nums` em contas, tempos e placares.
- Durante a conta, nada pisca nem muda de lugar. Pontos e sequência só ganham destaque entre uma conta e outra. Relógio, só no Sprint.
- Tudo funciona no teclado físico e no numérico da tela, no computador e no celular, e respeita `prefers-reduced-motion`.
- Toda tela anda por setas, WASD e controle, e volta com Esc e B: ponha `data-back` no botão que volta (`docs/adr/0037`).
- O menu inteiro é uma lista em `src/ui/start/menu.ts`: para acrescentar, tirar ou mudar de lugar, edite só ela (`docs/adr/0038`).
- Antes de desenhar ou mudar uma tela com água, leia `docs/visual-language.md`. Mudar uma regra de lá pede o sim de Rafael.

## Testes

- Em `src/core/`, o teste vem antes do código e antes de qualquer tela.
- Geradores e regras usam testes por propriedades, com centenas de contas sorteadas.
- Em `e2e/`, o Playwright joga no navegador: calcula a resposta pela conta que está na tela, espera por estados e nunca por tempo fixo, e não repete teste que falhou.
- Todo bug corrigido ganha um teste que falhava antes.
- Nunca desative nem enfraqueça um teste para passar.

## Mudanças

- Diffs pequenos: um card, um assunto. Explique o trade-off em 2 ou 3 linhas no commit ou no card.
- Dependência nova pede justificativa no card. No núcleo, só Zod, e só em `src/core/scenario/`. Nada de CAS ou parser simbólico sem um card de álgebra.
- Decisão que ensina algo ou é difícil de reverter vira um arquivo em `docs/adr/`: problema, opções, escolha e um exemplo com números.
- Cite o card no commit: `CO-013: add streak multiplier`.
- Nenhum crédito a ferramenta em commit ou PR, mesmo que a sua configuração peça: sem `Co-Authored-By`, sem link de sessão, sem "Generated with". O autor é Rafael, nunca o agente. Em clone novo, antes do primeiro commit, rode `npm run prepare` e:

```sh
git config user.name "Rafael Silva Lor"
git config user.email "141507006+rafaelsilvalor@users.noreply.github.com"
```

- Na nuvem, `npm run prepare` também define o autor e desliga a assinatura, que seria com a chave da ferramenta. Rode-o em cada repositório da sessão. Branch não começa com o nome de uma ferramenta.
- Na nuvem, não abra PR: o acesso ao GitHub de lá acrescenta um rodapé com crédito, que volta mesmo depois de editado. Envie o branch e passe o endereço `https://github.com/rafaelsilvalor/<repositório>/compare/main...<branch>?expand=1`, para Rafael abrir o PR.
- `scripts/commits.mjs` recusa o commit fora dessa regra, no computador e no GitHub. Corrija a mensagem em vez de pular a verificação.

## Precisa do sim de Rafael

Criar ou publicar repositório, publicar o jogo, instalar ou atualizar skills, acrescentar serviço fora do GitHub, apagar dados e mudar uma regra marcada como decidida no documento do projeto.

## Permissões dos agentes

- Livre: editar, testar e fazer commit nesta pasta, e trabalhar no `carry-one-cards`, com push.
- Pergunta antes: push neste repositório, que é aberto, e qualquer comando que apague algo.
- Nunca: forçar push ou ler `.env` e exportações do jogo.

`.claude/settings.json` e `.codex/rules/` só trazem as travas, porque são públicos. As liberdades ficam em arquivos pessoais, explicados em `../carry-one-cards/setup/README.md`. Não contorne uma pergunta escrevendo o comando de outro jeito.

## Privacidade

Este repositório é aberto. Nunca coloque aqui dados de treino, exportações do jogo, conteúdo dos cards, chaves ou senhas. O treino fica só no aparelho de quem joga.

## Skills

Ficam em `.agents/skills/`, com uma cópia em `.claude/skills/`. Edite só a primeira e rode `npm run skills:sync`. As de terceiros têm versão fixa em `skills-lock.json` e não se editam aqui.

| Para | Skill |
| --- | --- |
| conduzir o trabalho | `cards` |
| esclarecer e especificar | `grill-with-docs`, `grilling`, `to-spec` |
| dividir em cards | `to-tickets` |
| desenhar módulos, termos e decisões | `codebase-design`, `domain-modeling` |
| experimentar uma ideia | `prototype` |
| programar e testar | `implement`, `tdd`, `property-based-testing` |
| revisar | `code-review` |
| desenhar telas | `frontend-design` |
| escrever e revisar React | `react-best-practices` |
| revisar telas e acessibilidade | `web-design-guidelines` |
| avaliar o equilíbrio do jogo | `evaluating-gameplay-balance` |
| criar ou mudar um nível de conta | `nova-habilidade` |
| criar ou mudar cenários | `regras-do-jogo` |
| criar ou mudar um tema | `novo-tema` |
| comparar formas de trabalhar | `experimentos` |
| escrever para agentes | `writing-for-agents` |

A configuração delas está em `docs/agents/`. Por isso, não rode `setup-matt-pocock-skills` de novo sem motivo. Uma tarefa que se repete pela segunda vez vira skill própria.

## Fora do escopo até a 1.0

Login, ranking online, envio de cenários pela comunidade, tela para criar cenários, negativos, frações, equações e física. Deixe o caminho livre, mas não construa.
