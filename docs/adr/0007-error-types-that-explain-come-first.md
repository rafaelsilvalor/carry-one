# O tipo de erro que explica a conta vem primeiro

**Problema:** uma resposta errada pode servir em dois tipos. Em 47 + 38, quem responde 75 esqueceu o "vai um" e também errou por 10. O ponto fraco precisa de um tipo só.

**Opções:**

1. Guardar todos os tipos que servem. Nada se perde, mas a mesma resposta contaria duas vezes no ponto fraco.
2. A distância primeiro: errou por 1, errou por 10. É simples, mas o "vai um" esquecido nas unidades sempre viraria "errou por 10", que não diz o que treinar.
3. O que explica a conta primeiro, e a distância depois.

**Escolha:** a opção 3. A ordem é `missed_carry`, `missed_borrow`, `swapped_digits`, `off_by_one`, `off_by_ten` e, se nada servir, `unknown`. Ela está escrita só na lista de `src/core/validators/errorType.ts`.

O que cada um dos dois primeiros aceita:

- **"Vai um" esquecido:** pelo menos um "vai um" não entrou na coluna seguinte. O da frente também conta, como no [ADR 0005](0005-every-sum-has-a-level.md): 72 + 65 = 37.
- **Empréstimo esquecido:** a pessoa pegou emprestado e não descontou da coluna seguinte (72 − 38 = 44), ou fugiu do empréstimo e tirou o menor do maior na coluna (72 − 38 = 46). Os dois pedem o mesmo treino.

**Exemplo:**

| Conta | Resposta | Serve em | Fica |
| --- | --- | --- | --- |
| 47 + 38 = 85 | 75 | "vai um", errou por 10 | `missed_carry` |
| 72 − 38 = 34 | 44 | empréstimo, errou por 10 | `missed_borrow` |
| 500 − 41 = 459 | 549 | empréstimo, trocou algarismos | `missed_borrow` |
| 42 + 35 = 77 | 67 | errou por 10 | `off_by_ten` |

O custo: quem errou por 10 por outro motivo em 47 + 38 também recebe `missed_carry`. A resposta sozinha não mostra a diferença.

**Quando rever:** se o treino mostrar muitos `missed_carry` ou `missed_borrow` em quem já domina esses níveis, ou se entrar uma área nova, como a tabuada.

A tabuada, a multiplicação, a divisão e as sequências entraram depois, no [ADR 0017](0017-a-slip-gets-a-type-when-few-causes-fit.md). A ordem completa está lá.
