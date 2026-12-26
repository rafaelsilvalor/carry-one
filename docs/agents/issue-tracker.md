# Onde ficam os cards

As skills chamam isto de "issue tracker". Aqui não se usa GitHub Issues: o trabalho fica no repositório privado `carry-one-cards`, clonado ao lado deste, em `../carry-one-cards`.

| Quando a skill diz | Faça |
| --- | --- |
| publicar uma spec | crie `../carry-one-cards/specs/<assunto>.md` |
| publicar tickets | crie um arquivo por card em `../carry-one-cards/cards/CO-NNN-<slug-em-ingles>.md`, a partir de `TEMPLATE.md`, com o próximo número livre |
| dependências entre tickets | preencha `depends_on` |
| etiqueta `ready-for-agent` | `status: ready`, ou `backlog` se `needs_ok` for `true` |
| buscar um ticket | leia `../carry-one-cards/cards/CO-NNN-*.md` |
| comentar | acrescente uma linha em "Registro" no card |

Depois de criar ou mudar um card, atualize `../carry-one-cards/BOARD.md`. Nunca grave em `.scratch/`, e nunca copie conteúdo de card para este repositório, que é aberto.
