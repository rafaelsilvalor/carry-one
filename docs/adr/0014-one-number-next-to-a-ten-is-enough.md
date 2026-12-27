# Basta um número vizinho de uma dezena para o atalho valer

**Problema:** `mul_near_base_2d` treina o atalho de trocar um número pela dezena ao lado e acertar a diferença, como em 49 × 21. Era preciso dizer a que distância da dezena o número pode ficar, e se os dois precisam estar perto.

**Opções:** os totais são dos 8.100 pares de números de 10 a 99, com as duas ordens.

1. Os dois terminam em 1 ou 9: 324 contas. É o nível mais parelho, mas 49 × 27 fica de fora, e nela o atalho funciona igual.
2. Pelo menos um termina em 1 ou 9: 2.916 contas. O acerto é somar ou tirar o outro número uma vez só.
3. Pelo menos um termina em 0, 1 ou 9: 4.131 contas. Entram contas como 40 × 27, que já estão na dezena e não pedem acerto.
4. Pelo menos um termina em 1, 2, 8 ou 9: 5.184 contas. Em 48 × 27, o acerto pede antes o dobro de 27, e o nível fica com mais da metade de `mul_2d_2d`.

**Escolha:** a opção 2. Um número perto da dezena já basta para o atalho, e a distância de 1 deixa um acerto só. O outro número pode ser qualquer um de 10 a 99, até uma dezena inteira. O 11 e o 99 entram, porque estão a 1 de 10 e de 100.

**Exemplo:** 49 × 27 é 50 × 27 − 27, ou 1.350 − 27 = 1.323, e entra no nível. 48 × 27 seria 50 × 27 − 54, e só sai em `mul_2d_2d`. Esse nível aceita qualquer par e, por isso, também dá 49 × 27.

**Quando rever:** se os tempos de treino mostrarem que contas como 48 × 27 saem tão rápido quanto 49 × 27, ou que contas como 11 × 10 são fáceis demais para o nível.
