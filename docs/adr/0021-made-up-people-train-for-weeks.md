# Pessoas inventadas treinam por semanas, e melhoram com a prática

**Problema:** antes de alguém treinar de verdade, é preciso saber se o Treino leva adiante quem melhora, se segura quem chuta e se as revisões não se acumulam. Os jogadores da Escalada (ADR 0009) não servem sozinhos: eles nunca melhoram.

**Opções:**

1. Os mesmos jogadores da Escalada, sem mudança. Mostra o que é regra e sorte, mas não quem melhora.
2. Uma curva de aprendizado tirada de treinos reais. É o mais fiel, mas ainda não há treinos.
3. Os jogadores da Escalada, mais pessoas que melhoram com a prática e esquecem com os dias, com números inventados e escritos na tabela.

**Escolha:** a opção 3. `npm run simulate -- training` joga com o motor de verdade: a simulação só inventa a resposta, o tempo e os dias. Nenhuma regra do Treino mudou por causa desta medida.

## As pessoas

Chance de acerto e tempo vão em linha reta do primeiro nível da trilha ao último. O tempo é uma parte do tempo de referência.

| Pessoa | Acerto | Tempo ÷ referência | Treina |
| --- | --- | --- | --- |
| Responde sem ler | 6% a 1% | 0,05 | todo dia |
| Chuta | 75% a 45% | 0,30 a 0,50 | todo dia |
| Corre e se descuida | 90% a 70% | 0,40 a 0,60 | todo dia |
| Constante | 93% a 83% | 0,60 a 0,90 | todo dia |
| Cuidadosa e lenta | 95% a 85% | 0,90 a 1,30 | todo dia |
| Melhora | de 90% a 60% até 98% a 93% | de 1,10 a 1,80 até 0,50 a 0,80 | todo dia |
| Falta | igual a quem melhora | igual a quem melhora | 40% dos dias |
| 80%, 90% e 97% fixos | igual em todos os níveis | 0,70 | todo dia, desde `add_carry_2d` |

- **Prática:** 100 contas de um nível fazem metade do caminho, e 300 fazem três quartos. Cada dia tira 2% da prática. Praticar um nível não ajuda outro.
- **Limites:** nenhuma resposta sai em menos de 0,5 s. O tempo varia de metade a uma vez e meia da média, e em 3% das contas a pessoa se distrai e leva o dobro.
- **Pausa:** 0,5 s depois do acerto e 2,2 s depois do erro, como na Escalada. Aqui, elas contam nos 10 minutos.

## O que saiu

300 pessoas de cada tipo, 8 semanas, semente `simulate`, sem aceitar tempo-alvo menor. Três números são as marcas de 10%, 50% e 90%. Com outra semente e 150 pessoas, nenhuma mediana de nível desta tabela muda mais que 1. A trilha tem 27 níveis.

| Pessoa | Nível no fim | Vaivéns por semana | Rodam sem sair do lugar | Revisões que sobram por sessão |
| --- | --- | --- | --- | --- |
| Responde sem ler | 1 / 1 / 1 | 0 | 0% | 0 / 0 / 0 |
| Chuta | 1 / 2 / 3 | 15,1 | 86% | 0 / 0 / 0 |
| Corre e se descuida | 14 / 17 / 20 | 5,2 | 71% | 0 / 5 / 9 |
| Constante | 20 / 22 / 24 | 0,7 | 17% | 0 / 5 / 9 |
| Cuidadosa e lenta | 4 / 5 / 6 | 0 | 0% | 0 / 0 / 0 |
| Melhora | 16 / 17 / 17 | 1,4 | 0% | 0 / 0 / 2 |
| Falta | 10 / 11 / 13 | 0,4 | 0% | 0 / 0 / 0 |
| 80% fixo | 21 / 26 / 27 | 2,2 | 36% | 0 / 10 / 19 |
| 90% fixo | 27 / 27 / 27 | 0,1 | 0% | 3 / 8 / 13 |
| 97% fixo | 27 / 27 / 27 | 0 | 0% | 0 / 0 / 2 |

- **Quem melhora sobe, e quem chuta fica embaixo.** Quem chuta chega de passagem ao nível 5, e volta.
- **Há quem suba e desça sem parar.** Um vaivém é cair um nível e subir de novo. Roda sem sair do lugar quem, na segunda metade do tempo, faz pelo menos um por semana e termina no máximo um nível acima de onde essa metade começou. Isso acontece com quem não melhora. A janela é conferida a cada conta, e assim a sorte tem muitas chances: até quem acerta 80% passa de nível.
- **A fila tem limite.** Há no máximo uma revisão por nível. Com 80%, sobram 16 na 8ª semana e 16 na 26ª. Com 90%, a sobra cai de 10 para 5.
- **O atraso é de dias.** Com 80%, metade das revisões feitas acaba com até 1 dia de atraso, e 90% delas com até 5. Em 26 semanas, a mais velha que sobra passa de uma semana em algumas sessões: a marca de 90% é 8 dias.
- **Partes da sessão, para quem melhora:** 76% no nível atual, 14% em erros recentes e 10% em aquecimento. Com 80% fixo, 71%, 19% e 10%. Mas só 6% das contas são revisões, porque os erros da própria sessão vêm antes.

Dia em que metade das pessoas já tinha chegado, em 26 semanas de simulação, com 60 pessoas de cada tipo:

| Nível | Constante | Melhora | Falta |
| --- | --- | --- | --- |
| 5, `add_no_carry_2d` | 1 | 4 | 10 |
| 9, `add_carry_2d` | 2 | 12 | 31 |
| 12, `mul_table_10_12` | 3 | 23 | 59 |
| 17, `mul_2d_1d` | 5 | 51 | 138 |
| 20, `div_exact_2d_1d` | 11 | 87 | ninguém |
| 23, `sub_borrow_3d` | 31 | 153 | ninguém |
| 27, `mul_2d_2d` | 3% chegam | ninguém | ninguém |

O comando mostra todos os níveis.

## Os 20% de erros recentes

A revisão do CO-041 mediu 17 revisões que sobram com 80%, 9 com 90% e 0 com 97%. Aqui são 10, 8 e 0. Os dois últimos batem. O primeiro só chega a 16 nas duas últimas semanas, porque a fila cresce até lá. O registro daquela medida não diz o tempo por conta, que também muda o número.

| Mistura | Sobram com 80% | Sobram com 90% | Atraso com 80% | Nível de quem melhora |
| --- | --- | --- | --- | --- |
| 7, 2, 1 (hoje) | 0 / 10 / 19 | 3 / 8 / 13 | 0 / 1 / 5 | 16 / 17 / 17 |
| 6, 3, 1 | 0 / 5 / 14 | 0 / 2 / 7 | 0 / 0 / 3 | 16 / 17 / 17 |
| 5, 4, 1 | 0 / 0 / 9 | 0 / 0 / 3 | 0 / 0 / 1 | 16 / 17 / 17 |

Os 20% bastam para a fila não crescer sem fim, mas não para esvaziá-la com 80% ou 90% de acerto. **Proposta:** 6, 3, 1.

## O tempo-alvo menor prende quem sempre aceita

| Pessoa | Nível sem aceitar | Nível aceitando | Presas |
| --- | --- | --- | --- |
| 80% fixo, 8 semanas | 21 / 26 / 27 | 1 / 1 / 1 | 61% |
| Constante, 8 semanas | 20 / 22 / 24 | 14 / 16 / 19 | 40% |
| Melhora, 8 semanas | 16 / 17 / 17 | 14 / 16 / 17 | 1% |
| Melhora, 26 semanas | 22 / 23 / 23 | 17 / 18 / 19 | 75% |

Está presa quem termina abaixo de um nível que já alcançou, sem subir nas duas últimas semanas. Fora do último nível, a oferta vale para um nível que a pessoa acabou de deixar, e ele só volta a contar quando ela cai. Cada volta corta mais 10%, e nada devolve o tempo. Com cortes de 5%, prende menos, mas ainda prende: 38% de quem melhora, em 26 semanas.

**Proposta:** oferecer só no último nível. Em uma cópia descartável, em que cair devolvia o tempo de referência, 40 pessoas de cada tipo terminaram perto de quem nunca aceita: 25, e não 1, com 80% fixo.

## Outros dois achados

- **Subir e descer com calma:** com 30 contas, subindo com 27 e descendo abaixo de 21, os vaivéns de quem chuta caem de 15,1 para 7,1 por semana, e os da constante, de 0,7 para 0,3. O custo é quem melhora terminar no nível 16, e não no 17, e quem corre continua rodando. Descer só abaixo de 12, em 20, corta mais vaivéns, mas quem acerta 80% passa a viver no topo, com 17 revisões sobrando. **Proposta:** esperar treinos de verdade, porque os vaivéns não seguram quem melhora.
- **Certa, mas lenta, desce:** quem acerta 90% no tempo de referência começa no nível 9 e termina no 7. Subir pede tempo, e descer não olha o tempo. Com 0,80 da referência, chega ao topo; com 0,90, para no 12. Um tempo de referência curto demais teria o mesmo efeito. **Proposta:** conferir os tempos com treinos de verdade antes de mexer na regra.

**Exemplo:** a pessoa constante cai do nível 22 para o 21 com o tempo-alvo de 21 já cortado para 8,1 s, de uma referência de 9 s. Ela volta a subir, aceita de novo, e na próxima queda o mesmo nível pede 7,3 s. Ela não ficou mais rápida, e uma hora para de subir.

**O que isto não mostra:** que alguém aprende. A curva da prática foi inventada, e os dias da tabela dependem dela. Também ficam de fora cansaço, dias ruins, desistência e o teste inicial, que ainda não existe no motor. A tabela compara regras, e não promete prazos.

**Quando rever:** com treinos de verdade, para trocar as pessoas inventadas por medidas, e se alguma das propostas for aceita.
