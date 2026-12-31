# Third-party notices

The skills below are copied into `.agents/skills/` and `.claude/skills/`. Each folder keeps its own `LICENSE` (`LICENSE.txt` in frontend-design). The exact commit of each one is in `skills-lock.json`.

| Skills | Author | License | Changes |
| --- | --- | --- | --- |
| code-review, codebase-design, domain-modeling, grill-with-docs, grilling, implement, prototype, setup-matt-pocock-skills, tdd, to-spec, to-tickets, writing-for-agents | [Matt Pocock](https://github.com/mattpocock/skills) | MIT | none |
| property-based-testing | [Trail of Bits](https://github.com/trailofbits/skills) | CC BY-SA 4.0 | `SKILL.md` and `references/` copied unchanged; the README, logo and Codex interface file were left out |
| frontend-design | [Anthropic](https://github.com/anthropics/skills) | Apache 2.0 | none |
| web-design-guidelines | [Vercel Labs](https://github.com/vercel-labs/agent-skills) | MIT | none; the source declares MIT in its README without the text, so `LICENSE` comes from [web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines/tree/434b7f91364665f2f733b310ec54809bf8f37937), where `references/command.md` was written |
| react-best-practices | [Vercel Labs](https://github.com/vercel-labs/agent-skills) | MIT | the README, about building the skill, was left out; the source declares MIT without the text, as `LICENSE` explains |
| evaluating-gameplay-balance | [ABA Games](https://github.com/abagames/agentic-gamedev-skills) | MIT | none; `LICENSE` copied from the root of the source repository |

These skills guide coding agents. They are not part of the game that is built and published.

The fonts below are part of the game that is built and published.

| File | Author | License | Changes |
| --- | --- | --- | --- |
| `src/ui/fonts/big-shoulders-display-latin.woff2` | [The Big Shoulders Project Authors](https://github.com/xotypeco/big_shoulders), Copyright 2019 | [SIL OFL 1.1](src/ui/fonts/OFL.txt) | none; copied from the npm package `@fontsource-variable/big-shoulders-display` 6.0.0 |
| `src/ui/fonts/archivo-condensed-latin.woff2`, `src/ui/fonts/archivo-latin.woff2` | [The Archivo Project Authors](https://github.com/Omnibus-Type/Archivo) | [SIL OFL 1.1](src/ui/fonts/OFL-archivo.txt) | from the npm package `@fontsource-variable/archivo` 6.0.1; the width was fixed at 75 and at 100, with part of the weights |
| `src/ui/fonts/stix-two-text-constants.woff2` | [The STIX Fonts Project Authors](https://github.com/stipub/stixfonts) | [SIL OFL 1.1](src/ui/fonts/OFL-stix-two.txt) | from the npm package `@fontsource/stix-two-text` 6.0.1; only the letters of `src/ui/water/constants.ts`, joined in one file |

The music below is part of the game that is built and published. The game shows the same in its Credits screen. All of it was cut to repeat without a seam, made quieter and saved as MP3 at 112 kbps (`docs/adr/0028`).

| File | Work | Author | License | Changes |
| --- | --- | --- | --- | --- |
| `src/ui/music/menu.mp3` | [Sailor Vee](https://www.silvermansound.com/free-music/sailor-vee) | Shane Ivers, Silverman Sound Studios | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | the first 131 seconds |
| `src/ui/music/climb.mp3` | [Move Like This](https://ccmixter.org/files/jlbrock44/33397) | spinningmerkaba, with Snowflake, Alex Beroza and Texas Radio Fish | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | the version without the voice, the first 151 seconds |
| `src/ui/music/sprint.mp3` | [Dig Daggity Dog](https://ccmixter.org/files/jlbrock44/34664) | spinningmerkaba | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | the first 133 seconds |
| `src/ui/music/training.mp3` | [Night Jazz](https://freemusicarchive.org/music/Ketsa/cc-by-free-to-use-for-anything/night-jazz/) | Ketsa | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | the first 121 seconds |
| `src/ui/music/result.mp3` | [Whitecube plan](https://ccmixter.org/files/bigbonobo_combo/24080) | bigbonobo_combo, with SackJo22, Mauro Durão, Daniel Cambier and Janett Guruge | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 74 seconds from the middle |

The code below is part of the game that is built and published.

| Package | Author | License | Changes |
| --- | --- | --- | --- |
| `react`, `react-dom`, `scheduler` | [Meta Platforms, Inc. and affiliates](https://github.com/facebook/react) | [MIT](https://github.com/facebook/react/blob/main/LICENSE) | none |
| `vite`, only the small code it adds to load modules in older browsers | [VoidZero Inc. and Vite contributors](https://github.com/vitejs/vite) | [MIT](https://github.com/vitejs/vite/blob/main/LICENSE) | none |
| `zod` | [Colin McDonnell](https://github.com/colinhacks/zod), Copyright 2025 | [MIT](https://github.com/colinhacks/zod/blob/main/LICENSE) | none |
