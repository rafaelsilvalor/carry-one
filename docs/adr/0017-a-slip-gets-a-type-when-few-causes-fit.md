# Um engano só ganha um tipo quando poucas causas servem

**Problema:** os tipos do [ADR 0007](0007-error-types-that-explain-come-first.md) nasceram com a soma e a subtração. Nas áreas novas, 34 × 6 = 184 saía sem explicação, 10 × 7 = 80 saía como "errou por 10", e esquecer o último passo de uma sequência quase sempre saía como `unknown`.

**Opções:**

1. Um tipo para cada engano possível, com produtos parciais, "vai um" dentro das sequências e resto perdido na divisão. Explica mais, mas vários servem para a mesma resposta, e ainda não há runs de verdade que mostrem quais acontecem.
2. Só o produto vizinho e o "vai um". Atende à tabuada, e deixa as sequências sem explicação.
3. Os enganos que mudam uma coisa só na conta, e só onde a resposta aponta para poucas causas.

**Escolha:** a opção 3, com três tipos novos e um que já existia. Nenhum deles muda a soma, a subtração ou a divisão.

| Tipo | Onde | O que aceita | Exemplo |
| --- | --- | --- | --- |
| `missed_carry` | número vezes um algarismo | o "vai um" das unidades não entrou nas dezenas | 34 × 6 = 184 |
| `neighbor_product` | multiplicação | um dos números usado com 1 a mais ou a menos | 7 × 8 = 48 |
| `missed_step` | sequência | um dos passos não entrou | 8 × 7 − 19 + 6 = 37 |
| `flipped_sign` | sequência | um dos passos entrou com o sinal trocado | 8 × 7 − 19 + 6 = 31 |

A ordem completa é `missed_carry`, `missed_borrow`, `neighbor_product`, `missed_step`, `flipped_sign`, `swapped_digits`, `off_by_one`, `off_by_ten` e `unknown`. Continua escrita só na lista de `src/core/validators/errorType.ts`.

| Conta | Resposta | Serve em | Fica |
| --- | --- | --- | --- |
| 12 × 7 = 84 | 74 | "vai um", errou por 10 | `missed_carry` |
| 10 × 7 = 70 | 80 | produto vizinho, errou por 10 | `neighbor_product` |
| 9 × 5 = 45 | 54 | produto vizinho, trocou algarismos | `neighbor_product` |
| 8 × 7 + 10 + 20 = 86 | 66 | sem o 20, ou com −10 | `missed_step` |

O passo esquecido vem antes do sinal trocado porque guardar o resultado e seguir é o que a sequência treina. O sinal trocado só vale quando a conta não passa por baixo de zero: em 3 × 3 + 18 + 57 = 84, a resposta 48 exigiria 9 − 18, e por isso fica como `swapped_digits`. Os dois coincidem em cerca de 1% das respostas de `flipped_sign`.

## O que ficou de fora

- **Divisão:** o vizinho da tabuada em 56 ÷ 7 é 7 ou 9, que já é "errou por 1". Um tipo novo diria a mesma coisa. Esquecer o resto depois de um algarismo do resultado, como em 96 ÷ 6 = 11, ainda dá uma divisão que fecha em 31% das contas de `div_exact_2d_1d` e em 42% das de `div_exact_3d_1d`. Nas outras, a conta não fecha, e a pessoa tende a perceber. É o primeiro candidato a virar tipo, se as runs de verdade mostrarem esse engano.
- **Produto vizinho dentro da sequência:** em 8 × 7 − 19 + 6, um engano de 8 pode vir de qualquer uma das três contas. O tipo ficaria com 10% de todas as respostas a até 20 da certa, contra 2% do passo esquecido.
- **"Vai um" e empréstimo dentro da sequência:** mais de um terço dessas respostas também são "errou por 10", e não dá para saber em que passo foi.
- **"Vai um" com dois números de dois algarismos:** depende do método, e há mais de um. Em 49 × 27, quem usa 50 × 27 − 27 nem passa por ele. Se esquecer de tirar o 27, dá 1.350, que é o produto vizinho.
- **Produtos parciais, como 34 × 26 = 624:** a conta faz sentido, com 30 × 20 + 4 × 6, mas só serviria a dois níveis, e falta ver se acontece.
- **Vizinho de um algarismo só, como 34 × 6 com 3 × 6 = 15:** seriam 7 respostas por conta em `mul_2d_1d` e 13 em `mul_2d_2d`, e um tipo que serve para quase tudo não explica nada.

As runs guardadas ficam com o tipo que receberam no dia. Reler uma run antiga não muda o tipo dela.

**Quando rever:** se as runs de verdade mostrarem muitos `unknown` ou `off_by_ten` em `mul_2d_2d`, na divisão ou nas sequências.
