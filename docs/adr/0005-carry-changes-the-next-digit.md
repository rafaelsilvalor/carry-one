# Nos níveis com "vai um", ele sempre muda outro algarismo

**Problema:** `add_carry_2d` promete contas com "vai um", mas nem todo "vai um" dá o mesmo trabalho. Em 47 + 38, ele sai das unidades e muda a dezena. Em 72 + 65, ele só vira o 1 da frente de 137.

**Opções:**

1. Aceitar qualquer coluna que passe de 9. Toda conta cabe em um nível, mas entram contas em que não há nada para guardar de cabeça.
2. Exigir o "vai um" antes da primeira coluna: nas unidades, com dois algarismos; nas unidades ou nas dezenas, com três. A primeira coluna fica livre.
3. Proibir também que o resultado ganhe um algarismo. O nível fica mais parelho, mas 85 + 47 não aparece em lugar nenhum.

**Escolha:** a opção 2. O nível mede o que o nome diz: guardar o 1 e somar na coluna seguinte. O custo é que contas como 72 + 65 e 721 + 756 ficam fora dos dois níveis, porque também não são "sem vai um".

**Exemplo:** quem esquece o "vai um" em 47 + 38 responde 75, um erro que o jogo reconhece. Em 72 + 65, a resposta 37 seria outro engano.

**Quando rever:** se as contas que ficaram fora fizerem falta, em um nível próprio, ou se a simulação mostrar que o resultado com um algarismo a mais pesa no tempo.
