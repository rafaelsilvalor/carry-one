# O Treino sorteia cada conta pelo número dela

**Problema:** no Treino, a próxima conta depende da pessoa: do nível, dos erros e das revisões. Mesmo assim, a mesma semente e o mesmo histórico devem dar as mesmas contas. É preciso decidir de onde sai cada conta, como a mistura fica perto de 70, 20 e 10%, e o que acontece com a conta que está na tela quando os 10 minutos acabam.

**Opções para o sorteio:**

1. Uma lista por nível, como os degraus da Escalada (ADR 0002 e 0008). Serve para comparar pessoas, o que o Treino não faz. Um nível volta muitas vezes, e cada volta refaz a lista dele desde o começo.
2. A semente junto com o número da conta na run. Cada conta sai direto, sem refazer as anteriores.

**Opções para a mistura:**

1. Sortear a parte de cada conta, com 70, 20 e 10% de chance. É o mais simples, mas uma run de 60 contas pode ter 5 ou 20 de erros recentes, e o erro pode demorar a voltar.
2. Blocos embaralhados: de cada 10 contas, 7, 2 e 1 em uma ordem que muda.

**Escolha:** a opção 2 nas duas. O cenário guarda a mistura como `7, 2, 1`, e o bloco tem o tamanho da soma. Um erro volta no máximo no fim do bloco seguinte, se não houver outro esperando antes.

- O nível errado espera a volta dele. Só uma conta certa da parte de erros recentes tira o nível da espera. Se qualquer conta certa tirasse, o nível atual sairia na conta seguinte, sem voltar.
- A volta nunca tem a resposta do último erro do nível. Assim, 8 × 7 não conta como "outros números" depois de 7 × 8.
- A conta que está na tela aos 10 minutos ainda vale, e é a última. O Treino não tem relógio na tela nem recorde, e cortar uma conta no meio jogaria fora um esforço que a maestria pode usar. No Sprint, ela não vale.

**Exemplo:** Ana está em `mul_table_2_5` e erra 4 × 7 na 3ª conta. O primeiro bloco tem as vagas de erros recentes na 2ª e na 6ª conta. Na 2ª, ainda não havia erro, e a vaga foi para o nível atual. Na 6ª, volta uma conta de `mul_table_2_5`, que não é 4 × 7, 7 × 4 nem outra que dê 28.

**O que muda na proporção:** sem revisões vencidas, algumas vagas de erros recentes ficam sem conta e vão para o nível atual. Em 300 runs de 80 contas a partir de `add_carry_2d`:

| Acerto | Revisões vencidas | Nível atual | Erros recentes | Aquecimento |
| --- | --- | --- | --- | --- |
| 80% | nenhuma | 77,3% | 12,7% | 10% |
| 80% | 3 | 70,8% | 19,2% | 10% |
| 80% | 26 | 70% | 20% | 10% |

**Desde o `training@2`:** a mistura é `6, 3, 1` (ADR 0021). O sorteio é o mesmo, e os números acima são do `training@1`.

**Quando rever:** se o Treino passar a valer recorde, ou se as runs de verdade mostrarem que o erro volta cedo demais para ajudar.
