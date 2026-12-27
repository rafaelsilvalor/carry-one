# O tempo-alvo só diminui no último nível, e a mistura passa a 6, 3, 1

**Situação:** Rafael aprovou as três mudanças em 27/12/2026.

**Problema:** antes de alguém treinar, é preciso saber se o Treino leva adiante quem melhora, segura quem chuta e dá conta das revisões.

**Medida:** `npm run simulate -- training` joga semanas com o motor de verdade. Os jogadores do ADR 0009 treinam sem mudar, e dois novos melhoram com a prática: de 90–60% de acerto para 98–93%, e de 1,1–1,8 do tempo de referência para 0,5–0,8, do primeiro nível ao último. São chutes: 100 contas de um nível fazem metade do caminho, e cada dia tira 2%. O tempo varia em triângulo, de metade a uma vez e meia da média, e em 3% das contas dobra.

## Decisões

**1. Oferecer o tempo menor só no último nível.** Nos outros, a oferta só valia depois de uma queda, e nada devolvia o tempo. Nível no fim de 8 semanas, com a regra antiga (commit `d71bc32`, `--people 300`):

| Pessoa | Nunca aceita | Sempre aceita |
| --- | --- | --- |
| 80% fixo | 26 | 1 |
| Corre | 17 | 10 |
| Constante | 22 | 16 |
| Melhora, em 26 semanas | 23 | 18 |

Para avançar na trilha, a regra nova é igual a nunca aceitar.

**2. Mistura 6, 3, 1, no lugar de 7, 2, 1.** Encurta a fila, mas não a esvazia com 80%. Revisões que sobram por sessão, na mediana da semana:

| Mistura | 80%, semana 8 | 80%, semana 26 | 90%, semana 8 | 90%, semana 26 |
| --- | --- | --- | --- | --- |
| 7, 2, 1 | 16 | 16 | 7 | 5 |
| **6, 3, 1** | **12** | **12** | **1** | **0** |
| 5, 4, 1 | 6 | 7 | 0 | 0 |

O nível de quem melhora não muda. O cenário vira `training@2`.

**3. O tempo do teste inicial nunca fica abaixo do de referência.** Antes, eram 90% do tempo da pessoa, e quem era rápido no teste ficava preso no nível. Quem termina 8 semanas preso, abaixo de onde já chegou, com a regra antiga (commit `e825520`):

| Pessoa | 90% do tempo | Nunca abaixo da referência |
| --- | --- | --- |
| 80% fixo | 42% | 0% |
| Constante | 25% | 5% |
| Corre | 23% | 0% |
| Cuidadosa e lenta | 67% | 66% |
| Melhora | 0% | 0% |

Quem é devagar continua com 90% do próprio tempo.

## O que saiu, com as regras novas

300 pessoas de cada tipo, 8 semanas, 27 níveis. Três números são as marcas de 10%, 50% e 90%.

| Pessoa | Nível no fim | Vaivéns em 1.000 contas | Níveis percorridos | Rodam |
| --- | --- | --- | --- | --- |
| Chuta | 1 / 1 / 3 | 6,8 | 4 / 5 / 6 | 88% |
| Corre | 15 / 17 / 20 | 5,4 | 7 / 9 / 12 | 68% |
| Constante | 20 / 22 / 24 | 1,4 | 3 / 4 / 6 | 9% |
| Cuidadosa e lenta | 4 / 5 / 6 | 0 | 1 / 2 / 3 | 0% |
| Melhora | 16 / 17 / 17 | 2,1 | 5 / 5 / 6 | 0% |
| Melhora, e treina 40% dos dias | 10 / 11 / 13 | 1,2 | 3 / 4 / 5 | 1% |
| 80% fixo, desde o nível 9 | 19 / 26 / 27 | 4,2 | 4 / 8 / 14 | 6% |

- **Vaivém** é cair um nível e subir de novo. **Roda** quem, na segunda metade, faz 2 ou mais em 1.000 contas, termina no máximo um nível acima e não passa pelo último. A porcentagem depende dessa medida.
- **Quem melhora quase nunca roda:** até 1% em 8 semanas e 2% em 26. Rafael aceitou até 2 em 100, e a simulação reprova acima disso.
- **A linha de 80% é frágil:** com tempos espalhados por igual, a mediana cai de 26 para perto de 7.
- **Fila:** nunca passa de uma revisão por nível. Em 26 semanas, a mais velha que sobra tem até 3 dias de atraso em 9 de cada 10 sessões, com 80%.
- **Certa, mas lenta, desce:** com 90% de acerto no tempo de referência, vai do nível 9 ao 7. Subir pede tempo, e descer não olha o tempo.

**Exemplo:** a pessoa constante cai para um nível com referência de 9 s. Na regra antiga, já tinha aceitado 8,1 s, e na queda seguinte seriam 7,3 s, sem ela ter ficado mais rápida. Agora são sempre 9 s.

**O que isto não mostra:** que alguém aprende, nem em quantos dias. Faltam cansaço, dias ruins e desistência.

**Quando rever:** com treinos de verdade, começando pelos tempos de referência.
