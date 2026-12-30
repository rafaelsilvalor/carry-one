# 0032: A Evolução é calculada das runs, e abre no mapa de níveis

**Problema:** a pessoa precisa ver o que domina, se está mais rápida e o que treinar, sem que os pontos pareçam maestria (ADR 0003) e sem um dado novo guardado.

**Desenho:** Rafael escolheu a Maré entre três protótipos, em 30/12/2026. Cada nível é um bloco na coluna da sua área, e a água sobe com os níveis dominados. Os recordes ficam em uma aba separada.

**De onde vêm os números:**

- Nada é guardado. A tela lê todas as runs ao abrir, e um ano delas leva cerca de 3 ms de cálculo.
- O nível atual, os dominados e as revisões são os mesmos que o Treino calcula. A Escalada e o Sprint só entram no tempo e na acurácia de um nível.
- Uma semana são 7 dias, e a última termina hoje. Um ponto pede 5 contas, porque a mediana de uma ou duas salta demais. Sem dado, a tela diz isso, e nunca mostra zero.
- "Você ficou 11% mais rápido" compara as últimas 4 semanas com as 8 anteriores, cada nível com ele mesmo. Assim, subir para contas mais difíceis não parece piora. Sem ganho, ou com menos de 3 níveis para comparar, a frase não aparece.

**No Início:** no Azul é a sexta linha, a última que o ADR 0027 permite. Nos outros temas é um botão ao lado de Jogar.

**Sem biblioteca de gráficos:** são uma linha em SVG e barras em CSS. Todo gráfico tem os mesmos números em uma tabela ou em texto.

**Exemplo:** alguém acerta 500 contas de um nível na Escalada. O tempo típico dele muda, e o nível continua sem o ✓ até o Treino medir.

**Quando rever:** se o histórico deixar a tela lenta para abrir em um aparelho simples, ou se entrar uma área nova.
