# 0037: Toda entrada fala as mesmas teclas, e a marca anda pelo que se vê

**Problema:** o jogo andava como um site: Tab de item em item, e setas só no menu do Azul e no mapa. Rafael pediu, em 31/12/2026, o jeito de um jogo de computador: setas, WASD ou controle em toda tela, sem perder o clique e o toque.

**Opções:**

1. Cada tela diz para onde vai cada seta. É exato, mas são umas dez telas, dois temas e vários tamanhos, e cada botão novo pede uma linha.
2. Uma biblioteca de navegação espacial. Pronta, mas é mais uma dependência, e quer ser dona do foco que os leitores de tela usam.
3. Uma peça só, `src/ui/navigation/`, que acha o vizinho pela posição na tela.

**Escolha:** a opção 3. WASD e o controle viram seta, Enter e Esc, e seguem o mesmo caminho da tecla de verdade. A tela com regra própria, como os menus e o mapa, usa a seta primeiro. O que ela não usa vai para a peça.

**Como anda:**

- Vence o item mais perto, e estar fora da linha pesa o dobro. Para os lados, só vale o que está mais ao lado do que acima.
- Em um grupo de opções, a marca é a escolha, como já era. Quem chega de fora entra pela opção escolhida.
- Nos menus, cima e baixo andam pelas linhas, e os lados mudam o valor ou o nível (docs/adr/0038).
- Esc e B apertam o botão com `data-back`. Uma tela nova que volta precisa dele.
- WASD vale pelo lugar da tecla, e não pela letra, para funcionar em qualquer teclado.

**Exemplo:** na Evolução, a marca está em "Início", que acaba em x = 234. O mapa começa em 656, a 422 de distância, e a primeira linha dele está 138 acima. Como 138 é menos que 422, a direita leva ao mapa. Em uma lista, a linha de cima está a 0 para o lado, e a esquerda não faz nada.

**Limites:** o navegador só mostra um controle depois do primeiro botão, e não deixa a página abrir uma lista por ele. Por isso A passa para o próximo valor. Os botões seguem o desenho do Xbox.

O controle só é lido no formato padrão dos navegadores: em outro, um eixo parado pode parecer uma direção, e a marca andaria sozinha. Ele também não abre a janela de escolher arquivo, que pede tecla, clique ou toque, e a tela diz isso. Nos primeiros 600 ms de uma tela, Esc e B não valem, como os outros botões.

Durante a conta, os botões do controle escrevem números (docs/adr/0039).

**Quando rever:** se uma tela precisar de um caminho que a posição não explica, ou quando as teclas puderem ser trocadas.
