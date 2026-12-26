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

The font below is part of the game that is built and published.

| File | Author | License | Changes |
| --- | --- | --- | --- |
| `src/ui/fonts/big-shoulders-display-latin.woff2` | [The Big Shoulders Project Authors](https://github.com/xotypeco/big_shoulders), Copyright 2019 | [SIL OFL 1.1](src/ui/fonts/OFL.txt) | none; copied from the npm package `@fontsource-variable/big-shoulders-display` 6.0.0 |
