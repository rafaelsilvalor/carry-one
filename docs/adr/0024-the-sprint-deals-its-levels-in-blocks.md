# O Sprint distribui os níveis em blocos

**Situação:** Rafael aprovou os blocos em 29/12/2026, com a especificação do Sprint.

**Problema:** um Sprint tem de 10 a 30 contas, de níveis que valem pontos diferentes. O recorde deve medir a pessoa, e cada run nova usa outra semente. Se a semente decide quantas contas caras aparecem, parte do recorde é sorte.

**Opções:**

1. Sortear o nível de cada conta, como nos degraus da Escalada. É o mais simples, e em runs curtas a sorte pesa.
2. Blocos embaralhados: cada bloco traz cada nível uma vez, em uma ordem que muda. Quem presta atenção pode prever o nível da última conta do bloco, mas não a conta.
3. Uma ordem fixa de níveis. Não tem sorte nenhuma, mas a pessoa decora a ordem.

**Escolha:** a opção 2. A lista não depende das respostas nem do tempo, então a mesma semente dá as mesmas contas a todos.

**Exemplo:** quatro níveis, `mul_table_6_9` (50 pontos), `div_table` (60), `add_carry_2d` (60) e `sub_borrow_2d` (80). Alguém acerta tudo, sempre no tempo de referência, com 0,5 s de espera depois de cada conta. Em 5.000 sementes, sem o bônus do fim:

| | Menor total | Mediana | Maior total | Contas de `sub_borrow_2d` |
| --- | --- | --- | --- | --- |
| Opção 1 | 1.424 | 1.586 | 1.734 | de 0 a 12 |
| **Opção 2** | 1.528 | 1.566 | 1.588 | 4 ou 5 |

A mesma pessoa, jogando igual, varia 310 pontos na opção 1 e 60 na opção 2.

**Quando rever:** se uma dificuldade tiver tantos níveis que a run não complete dois blocos.
