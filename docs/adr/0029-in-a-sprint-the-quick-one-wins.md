# 0029: No Sprint, quem é mais rápido ganha de quem só acerta mais

**Situação:** os níveis, pontos e tempos foram aprovados por Rafael em 29/12/2026. A simulação e o sim dele para esta decisão, para o limite de quem chuta e para o mínimo de respostas do bônus são de 30/12/2026.

**Problema:** na Escalada, quem corre e acerta 80% rende menos que quem vai devagar e acerta 90%. No Sprint, o relógio é o mesmo para todos, e quem responde em metade do tempo faz quase o dobro das contas. A regra da Escalada ainda serve aqui?

**Opções:**

1. Mudar os pontos até o mais lento passar. Sem nenhum bônus de velocidade, ele ainda perde nas três dificuldades: 980 a 1.314 na Leve, 1.181 a 1.777 na Média e 1.139 a 1.868 na Difícil. Só uma sequência três vezes mais forte chega perto, e nem ela inverte.
2. Aceitar que o Sprint mede contas certas por minuto, e conferir outra coisa: no mesmo ritmo, acertar mais tem de render bem mais.

**Escolha:** a opção 2, com as mesmas regras de pontos da Escalada. No ritmo de quem corre, passar de 80% para 90% de acerto rende de 34% a 46% a mais. E quem acerta 80% só empata com quem acerta 90% se for cerca de 20% mais rápido.

**Exemplo:** `npm run simulate -- sprint-light`, `sprint-medium` e `sprint-hard`, com 1.000 runs por perfil e a semente `simulate`. Cada célula é a média de pontos e a de respostas.

| Perfil | Leve | Média | Difícil |
| --- | --- | --- | --- |
| Responde sem ler | 80 em 52 | 150 em 50 | 227 em 46 |
| Chuta rápido, 60% | 1.318 em 47 | 1.895 em 34 | 2.127 em 24 |
| Corre, 80% | 1.869 em 47 | 2.524 em 32 | 2.668 em 21 |
| Equilibrado, 88% | 1.557 em 36 | 1.972 em 24 | 1.940 em 15 |
| Vai devagar, 90% | 1.028 em 27 | 1.234 em 17 | 1.203 em 10 |
| Quase perfeito, 97% | 2.679 em 40 | 3.201 em 26 | 2.938 em 16 |
| De 80% para 90%, no ritmo de quem corre | +46% | +40% | +34% |

- **Chutar sem ler:** o limite da Escalada, um vigésimo de quem vai devagar, falha nas três dificuldades: aqui é 8%, 12% e 19%. O limite do Sprint foi escolhido depois de ver esses números: um quarto. Ele vale para quem espera a resposta certa. Quem pula toda resposta certa em 0,4 s passa dele: 311, 525 e 677, ou 29%, 42% e 56%. Não chega a um bom recorde, e pede uma resposta a cada 0,2 s. Na Difícil o número real é menor, porque o perfil acerta 1% até em contas de três algarismos.
- **Ninguém fica sem contas:** a lista não tem fim, e um teste responde quase 200 vezes em 2 minutos.
- **Mínimo de respostas para o bônus:** são 8, o menor número de respostas de quem vai devagar na Difícil. Com 10, a proposta anterior, esse perfil ficava sem o bônus em 15% das runs, mesmo acertando 90%.

O modelo tem os limites do ADR 0009: a chance de acerto depende só da posição do nível na lista, sem cansaço nem nervosismo.

**Quando rever:** com runs de verdade, ou se chutar sem ler aparecer em algum recorde.
