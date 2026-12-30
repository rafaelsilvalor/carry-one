# O tema pode ter uma forma, e a pessoa escolhe a inclinação

**Problema:** o tema Azul precisa de faixas inclinadas atrás da conta. A decisão 0010 deixou o tema só com dados, para nenhum arquivo esconder a conta nem trazer CSS de fora. E inclinar a conta pode cansar ou atrapalhar, então a pessoa precisa poder mudar, e nós precisamos poder medir.

**Opções:**

1. O tema traz posições, tamanhos e ângulos livres. Permite qualquer desenho, mas um arquivo ruim tira a conta da tela, e dois temas com 7° e 8° nunca se comparam.
2. O tema traz as cores das faixas e escolhe inclinações de uma lista do jogo. O desenho fica no código, igual em todos.

**Escolha:** a opção 2. O campo `shape` é opcional, e um tema sem ele fica como antes.

**Um tema pode mudar:** cores, fontes, sons, intensidade dos efeitos, as cores das faixas e da listra e quais inclinações oferece. A primeira da lista vale antes de qualquer escolha.

**Um tema não pode mudar:** regras, pontos, textos, nem o ângulo por trás de um nome. Também não escolhe onde a conta fica nem o tamanho dela: com faixas, ela vai para a esquerda e diminui para caber, do mesmo jeito em todos os temas. O texto sobre cada faixa e o que passa sobre a listra do fundo precisam de contraste 4,5:1.

**As inclinações:** `deg4`, `deg10`, `frame` (números retos, só as bordas inclinam) e `straight`. O nome vai para o histórico, então o sentido dele nunca muda: 6° seria um nome novo.

**O que cada run guarda:** a Escalada e o Treino guardam `look`, com o tema e a inclinação do começo da run. Sem faixas na tela, a inclinação não aparece. É o caso de qualquer tema em uma tela menor que 800 × 600, porque ali as faixas não cabem, seja um celular ou uma janela pequena no computador. Mudar o tamanho da janela no meio da run pode tirar ou pôr as faixas, e fica guardado o que havia no começo. O teste inicial não guarda, porque não é uma run. O arquivo exportado passou para a versão 4, e as versões 1 a 3 continuam abrindo.

**Exemplo:** com um tema de faixas a 4°, uma run no computador guarda `{ "theme": "blue", "tilt": "deg4" }`. A mesma pessoa, no celular, guarda `{ "theme": "blue" }`. Comparar só pelo tema juntaria uma conta inclinada com uma reta.

**Quando rever:** quando houver um desenho de faixas para celular, ou se um tema precisar de uma forma que não seja faixa.
