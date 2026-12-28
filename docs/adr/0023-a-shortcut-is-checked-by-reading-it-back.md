# O atalho é calculado, e o que ele diz do erro só afirma o que os números mostram

**Problema:** depois de um erro no Treino, a tela explica um atalho para aquela conta e diz o que a resposta mostra sobre o erro. Uma explicação errada ensina errado, e uma causa inventada desanima.

**Opções:**

1. Um texto pronto por nível. É simples, mas não fala da conta que a pessoa errou.
2. O núcleo monta o atalho de cada conta, e a tela escreve. Fala daquela conta, e pede uma prova de que nunca erra.

**Escolha:** a opção 2, com três regras.

- **O atalho é uma igualdade.** Cada forma nova de escrever a conta vale a resposta certa, e o último passo dá essa resposta. Os testes leem o texto nos dois idiomas e refazem a conta com outro código, em milhares de contas de cada nível.
- **O que os números mostram é afirmado, e a causa é suposta.** "1.050 é 50 × 21" é um fato. "Faltou o vai um" é só a causa mais provável, e por isso começa com "Parece que". Quando nada é claro o bastante, aparece a ideia do atalho.
- **Parar no meio do atalho vem antes do tipo de erro.** Diz mais do que "errou por 10", e aponta o passo que faltou. É só da tela: o `errorType` guardado na run não muda.

**Exemplo:**

| Conta | Resposta | O que a tela diz |
| --- | --- | --- |
| 49 × 21 = 1.029 | 1.050 | 1.050 é 50 × 21. Faltou tirar 21. |
| 34 × 6 = 204 | 184 | Parece que faltou o "vai um". |
| 60 ÷ 5 = 12 | 10 | não diz "faltou dividir por 5", embora um passo seja 10 ÷ 5: 10 ÷ 5 não dá 12 |

O último caso foi achado pelo teste: um passo seguinte pode começar pelo mesmo número por acaso.

**Quando rever:** se as pessoas usarem outro atalho para um nível, ou se entrar uma área nova.
