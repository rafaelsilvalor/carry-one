# A linguagem visual do Azul

Pedido de Rafael em 31/12/2026: escrever as regras das telas do jogo, para nenhuma tela nova fugir delas. Vale para os temas com **água** e tem como referência a escada da Escalada e a escada de mão do Treino. As palavras estão em `GLOSSARY.md`.

**Em uma frase:** barras grandes que se inclinam com a tela, e uma só em vermelho, que diz onde você está.

## Desenhos

1. **Só barras retas e inclinadas.** Nada de ícone, quadradinhos, curva, contorno de objeto, foto ou emoji. A ideia aparece pelo ritmo das barras: som é uma onda delas, exportar é uma subida.
2. **Três estados, sempre com o mesmo sentido:**

   | Barra | Quer dizer |
   | --- | --- |
   | branca | feito, ou cheio |
   | só o contorno, em azul-claro | o que vem pela frente, ou vazio |
   | vermelha | aqui, agora, o escolhido, o próximo |

3. **Uma vermelha por desenho.** Com duas, nenhuma diz onde você está.
4. **Barras finas, com água entre elas.** De 6 a 14 pistas por desenho. Com poucas coisas para mostrar, sobram pistas vazias, e a barra não engorda.
5. **O desenho não encosta no menu.** Barra em pé pode sair por baixo ou por cima da tela. Barra deitada começa e termina dentro da água.
6. **O desenho não inventa.** Se fala do que a pessoa fez, usa os dados dela. Se não há dado, fica o contorno. Um desenho que só ilustra uma ideia, como o do Histórico, não leva número nem placa. Pontos de jogos diferentes não se comparam.

**Exceção:** o desenho do controle na conta tem contorno, curva e as quatro cores do Xbox. Rafael pediu em 01/01/2027, para ajudar a decorar os botões. Vale só para ele.

## Placa

7. **Uma placa azul-escura, reta** quando o ângulo é o de números retos. Tem no máximo três linhas: o que é, o número grande e o detalhe, como em `Recorde`, `2.070`, `Degrau 7 de 8`. O relógio do Sprint é a exceção, com o recorde em uma segunda placa.
8. **Só há placa quando há algo a dizer** que a linha do menu ainda não disse.

## Tela

9. **Painel escuro de um lado, água do outro**, com a mesma inclinação na borda, nas barras e no recuo das linhas. Quem dá o ângulo são as variáveis do começo de `menu.css`: nenhum desenho tem ângulo próprio.
10. **Uma faixa branca com a ponta vermelha** marca a linha. É a única área branca grande da tela.
11. **Até cinco linhas por nível**, letras de tamanho moderado e espaço livre em volta. A linha marcada tem o nome e uma frase.
12. **Cores só do tema**, por variável. Nada de sombra, degradê, canto arredondado ou borda decorativa fora da água.
13. **Cada barra entra em sequência**, uma vez, ao marcar a linha. Depois fica parada. Com movimento reduzido, já aparece pronta.

## Desenho novo

1. Escreva em uma frase o que ele diz e o que é a barra vermelha. Se não houver resposta para a vermelha, a ideia ainda não está pronta.
2. Acrescente-o em `src/ui/start/bars.ts` e cite o nome em `menu.ts`.
3. Rode `npm run check`: `tests/menu.test.ts` confere as regras 3 e 4, e na 5 as barras deitadas. As outras se conferem olhando.
4. Mostre a Rafael em imagem, ao lado da escada da Escalada, antes de publicar.

Mudar uma destas regras pede o sim de Rafael.
