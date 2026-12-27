# Uma sequência começa pelo produto e nunca volta a um algarismo

**Problema:** `chain_3step` treina guardar um resultado na cabeça, como em 8 × 7 − 19 + 6. Faltava dizer quais contas cabem no nível. E a tela precisava de um texto para uma conta em que os sinais variam, sem que o núcleo devolvesse texto.

## Quais contas cabem

**Opções:** os totais contam a ordem dos números, e em todas, depois da multiplicação, todo resultado é 10 ou mais.

1. Um produto de dois números de 2 a 9, e depois duas somas ou subtrações de números de 2 a 99: 1.170.978 contas.
2. O mesmo, com a tabuada até o 12: 2.637.854 contas. Treina mais produtos, mas mistura no mesmo nível a tabuada do 10 ao 12, que já tem o dela.
3. O mesmo que a opção 1, com números de 2 a 9 em todos os passos: 13.346 contas. É mais fácil, e quase não exige guardar um resultado de dois algarismos.
4. O mesmo que a opção 1, sem as contas em que o último passo desfaz o anterior, como 8 × 7 − 19 + 19: 1.164.035 contas. É uma regra a mais para tirar 6.943 contas, 0,6% do total.
5. O produto em qualquer posição, como em 6 + 8 × 7. Treina também a precedência, que é outra habilidade, e quem lê da esquerda para a direita erra sem ter errado a conta.

**Escolha:** a opção 1. Rafael fixou o mínimo de 10 em 27/12/2026. Só com resultados acima de zero, o nível teria 1.280.336 contas, mas 20% das sorteadas terminariam em 1 a 9, e o 1 seria a resposta mais comum. Com o mínimo, a mais comum é o 10, em 4,8% das sorteadas: o ganho é não ter resposta de um algarismo, e não uma distribuição mais igual. Com o produto em primeiro lugar, ler da esquerda para a direita e seguir a precedência dão o mesmo resultado.

O sinal é sorteado antes do número, meio a meio sempre que os dois cabem. Se cada passo possível tivesse a mesma chance, depois de 3 × 5 sairiam 98 somas para cada 4 subtrações.

**Exemplo:** a fronteira é o resultado parcial. 3 × 4 − 2 + 5 cabe, porque passa por 10. 3 × 4 − 3 + 5 não cabe, porque passa por 9, embora termine em 14. O produto pode ser menor que 10: 2 × 2 + 6 + 3 cabe.

## Como a conta vira texto

**Opções:**

1. Uma chave de tradução para cada combinação de sinais, como `prompt.chain_subtract_add`. São 4 chaves por idioma, que dobram a cada passo a mais.
2. O núcleo devolve uma lista de números e sinais, e a tela junta. A ordem e os sinais saem de `locales/`.
3. O valor de uma mensagem pode ser outra mensagem. 8 × 7 − 19 + 6 é `prompt.add`, com 6 à direita e, à esquerda, a mensagem de 8 × 7 − 19.

**Escolha:** a opção 3. As chaves que já existem bastam para qualquer sequência, e cada idioma continua dono dos seus sinais. O custo é que `values` deixa de ter só números. O tipo `ChainPrompt` só aceita soma e subtração depois da primeira operação, e por isso o texto nunca precisa de parênteses.

**Quando rever:** se o treino mostrar que contas como 9 × 9 + 98 + 97 e 2 × 2 + 3 + 2 são diferentes demais para um nível só, ou quando uma sequência precisar de parênteses.
