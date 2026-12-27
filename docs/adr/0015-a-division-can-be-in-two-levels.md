# Uma divisão pode estar em dois níveis

**Problema:** `div_table` desfaz a tabuada do 2 ao 12, e `div_exact_2d_1d` tem resultado de dois algarismos, para não repetir a tabuada. Mas a tabuada também dá resultados de dois algarismos: 10, 11 e 12. Era preciso dizer onde entram contas como 72 ÷ 6 = 12.

**Opções:** os totais são de `div_table`, `div_exact_2d_1d` e `div_exact_3d_1d`.

1. Deixar cada conta em todos os níveis em que ela cabe: 121, 106 e 1.645 contas. As definições são curtas, mas 24 contas ficam em dois níveis: 23 em `div_exact_2d_1d` e só 108 ÷ 9 em `div_exact_3d_1d`.
2. Tirar da divisão exata o que está na tabuada: 121, 83 e 1.644 contas. Nada se repete, mas `div_exact_2d_1d` passa a ter resultado a partir de 13, um limite que o nome não explica.
3. Tirar da tabuada o que está na divisão exata: 97, 106 e 1.645 contas. Nada se repete, mas `div_table` deixa de desfazer a tabuada inteira: teria 72 ÷ 12 e não 72 ÷ 6.

**Escolha:** a opção 1. Cada nível cumpre o que o nome diz, e as duas formas de resolver valem: quem sabe a tabuada lembra que 6 × 12 é 72, e quem não sabe divide 60 e depois 12. Um nível dentro de outro já existe na subtração, com `sub_borrow_round` e `sub_borrow_3d`.

**Exemplo:** 72 ÷ 6 está em `div_table` e em `div_exact_2d_1d`. Já 72 ÷ 8 = 9 só está em `div_table`, e 84 ÷ 6 = 14 só está em `div_exact_2d_1d`.

**Quando rever:** se os tempos de treino mostrarem que as 23 contas repetidas são fáceis demais para `div_exact_2d_1d`.
