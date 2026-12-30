# 0027: Um tema com água troca o Início por um menu

O menu azul que Rafael aprovou tem as escolhas em um painel e, ao lado, uma cena de cada modo. A Mistura continua com a lista.

**Decisão:** os dois são a mesma tela, com os mesmos botões de rádio, a mesma ação e as mesmas opções. Quando o tema desenha água, `menu.css` muda a posição de tudo, e entram a cena e duas últimas linhas: Evolução e Ajustes, que guarda as opções. Trocar de tema não refaz a tela nem tira o foco do lugar.

**Um eixo só:** o painel e a cena giram em volta do mesmo ponto da borda entre eles, com os ângulos de `run/bands.css`. Nas medidas de cada lado tudo é reto, e na tela toda barra termina na borda.

**Com letras retas** (`frame`), a barra da escolha tem a forma da faixa da conta: o topo sobe para a direita, a ponta segue a borda, e os textos e as outras linhas ficam retos. Pedido de Rafael em 30/12/2026.

**Cenas verdadeiras:** a cena da Escalada tem um degrau para cada degrau do cenário, e o rosa é onde o recorde parou. A do Treino tem um nível para cada nível da trilha. A do Sprint são as dificuldades dele, que também se escolhem ali (ADR 0031). Um modo novo precisa de uma cena com os dados dele. A da Evolução é o mapa de níveis que ela abre (ADR 0032). Leitores de tela não leem a cena, porque a linha da escolha diz o mesmo.

**Entrada:** a água cobre o menu em 0,32 s e só depois a run abre, já descoberta. Nada passa na frente da conta, porque o tempo dela já está correndo.

**Primeiro tema:** sem escolha guardada, o jogo abre no Azul em telas a partir de 800 × 600 e na Mistura nas menores. Isso se decide ao abrir, e mudar o tamanho da janela não troca o tema.

**Letras a tempo:** uma fonte do jogo só aparece se chegar antes da primeira tela (`font-display: optional`), para a conta nunca mudar de lugar. Por isso `index.html` pede logo as do tema que vai abrir: o escolhido ou, sem escolha, o do tamanho da tela. Um tema novo com fonte do jogo precisa da linha dele ali, com `data-theme`. O custo: quem usa a Mistura no computador também pede as duas do Azul na primeira visita, uns 73 KB, que a cópia sem internet baixaria de qualquer jeito.

**Quando rever:** se a lista passar de seis linhas e não couber em 600 px de altura.
