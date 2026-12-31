# 0038: O menu inteiro é uma lista só, em níveis

**Problema:** o Início juntava corridas, dificuldades, sete ajustes e o histórico em uma tela. Rafael disse, em 31/12/2026, que isso tinha cara de site, e pediu menus de jogo: poucas opções por vez, grupos que se abrem, e valores que mudam para os lados ou ligam e desligam. Pediu também que desse para mudar depois sem dor.

**Opções:**

1. Uma tela para cada menu. Cada uma pode ser diferente, mas são doze telas com as mesmas teclas, a mesma faixa e a mesma volta, e um grupo novo mexe em todas elas.
2. Uma lista de dados com a árvore toda, e uma tela só que desenha o nível em que a pessoa está.

**Escolha:** a opção 2. A lista está em `src/ui/start/menu.ts`. Dela saem as linhas, as teclas, o caminho de volta e o desenho de cada linha.

**Como mudar:**

| Para | Mexa em |
| --- | --- |
| mudar de lugar, tirar ou criar um grupo | a lista `menu`, e os textos `menu.<id>` e `menu.<id>.about` nos idiomas |
| acrescentar um ajuste | a lista, `settingTexts` e o que ele pode ser, em `useSettings.ts` |
| acrescentar um desenho | `bars.ts`, com as regras de `docs/visual-language.md` |
| acrescentar uma Escalada ou um Sprint | nada: o arquivo em `scenarios/` já vira uma linha |
| mudar o tamanho das letras e das linhas | as variáveis no começo de `menu.css` |

O TypeScript recusa uma linha sem o texto dela, e um ajuste sem os valores.

**Exemplo:** para o modo Online, a linha seria `{ id: 'online', drawing: 'online', opens: 'online' }` dentro de `play`, com dois textos por idioma, um desenho e a tela que ela abre. As teclas, o controle, o toque e a volta já funcionam. Um grupo sem nada dentro não aparece: no celular não há faixas, e Ângulo some sozinho.

**Como anda:**

- A marca é o foco. Cima e baixo dão a volta na lista. Direita e Enter entram, esquerda e Esc voltam para a linha de onde a pessoa veio.
- Em um ajuste, os lados mudam o valor. O volume para nas pontas, e os outros dão a volta.
- O mouse marca ao passar e abre com um clique. O dedo só marca ao soltar: antes disso a lista mudaria de altura debaixo dele, e o toque se perderia.
- O segundo clique de um duplo não conta, ou abriria também o que apareceu no lugar. Vale por 300 ms: o navegador espera 500, e quem já sabe o caminho perderia o toque.
- A primeira linha joga de novo a última escolha, então quem só quer jogar aperta Enter uma vez.

**Limite:** um ajuste que se usava em dois toques agora pede quatro. Em troca, cada tela tem no máximo cinco linhas.

**Quando rever:** quando o celular ganhar as áreas dele, ou se um nível passar de seis linhas.
