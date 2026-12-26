# Pessoas inventadas medem o equilíbrio, e erram mais a cada degrau

**Problema:** antes de alguém jogar, é preciso saber se chutar compensa e se dá para chegar ao topo. Isso pede jogadores simulados, e o resultado depende de como eles erram.

**Opções:**

1. A mesma chance de acerto em todas as contas. É simples, mas ninguém acerta 300 − 148 tanto quanto 7 + 5.
2. Uma chance para cada nível, tirada de treinos reais. É o mais fiel, mas ainda não há treinos.
3. Uma chance no primeiro degrau e outra no último, em linha reta entre eles. O tempo segue a mesma ideia, medido em partes do tempo de referência.

**Escolha:** a opção 3. O perfil "80%" acerta 90% no primeiro degrau e 70% no último: 80% é a média entre os degraus. Todos os perfis recebem as mesmas contas e a mesma sorte, e a semente repete a tabela. O modelo não tem cansaço, nervosismo nem melhora.

**Exemplo:** `npm run simulate`, com `climb-add-sub@1` e 5.000 runs por perfil. Nenhum número do cenário mudou por causa desta medida.

| Perfil | Chance de acerto | Tempo ÷ referência | Média | Mediana | Acertos medidos | Chega ao topo | Degrau médio |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Responde sem ler | 6% a 1% | 0,05 | 6 | 0 | 5,9% | 0,0% | 1,0 |
| Chuta rápido | 75% a 45% | 0,30 a 0,50 | 323 | 249 | 72,1% | 0,0% | 2,2 |
| Corre, 80% | 90% a 70% | 0,40 a 0,60 | 1.137 | 891 | 85,2% | 0,5% | 4,1 |
| Equilibrado, 88% | 93% a 83% | 0,60 a 0,90 | 1.967 | 1.498 | 89,5% | 10,1% | 5,4 |
| Vai devagar, 90% | 95% a 85% | 0,90 a 1,30 | 2.163 | 1.907 | 91,2% | 19,7% | 6,1 |
| Quase perfeito, 97% | 99% a 95% | 0,60 a 0,80 | 5.408 | 5.207 | 97,0% | 86,4% | 7,8 |

Os acertos medidos passam da média do perfil porque quem cai cedo só vê as contas fáceis. Com a chance igual em todos os degraus, em 3.000 runs com outra semente, a ordem se mantém: 677 pontos para quem corre e acerta 80%, e 1.843 para quem vai devagar e acerta 90%.

**Quando rever:** quando houver treinos reais. Até lá, a tabela compara perfis, mas não diz se o jogo está fácil ou difícil para uma pessoa.
