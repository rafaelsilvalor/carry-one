# A Escalada com todas as áreas tem doze degraus

**Situação:** Rafael aprovou os degraus, pontos e tempos de referência em 27/12/2026.

**Problema:** a Escalada só tem soma e subtração. Faltam tabuada, multiplicação, divisão e sequência, sem mexer no `climb-add-sub@1`, para os recordes dele continuarem valendo. A run sobe com 5 acertos por degrau e acaba no terceiro erro: cada degrau a mais alonga a run e afasta o topo.

**Opções:** todas são um cenário novo, herdam pontos por velocidade e sequência e fim da run de `climb-add-sub@1`, e seguem de perto a ordem da trilha do Treino.

1. A trilha inteira: 27 níveis em 17 degraus. Nada fica de fora, mas o topo fica longe demais, e `mul_table_6_9`, sozinho em um degrau, repete alguma em 5 contas em 35% das vezes, porque só tem 16.
2. Doze degraus com 18 níveis: cada um traz uma habilidade, ou duas parecidas.
3. Oito degraus com 18 níveis, misturando áreas no mesmo degrau. É a mais curta, mas nos degraus com três níveis, em 38% das vezes, os 5 acertos vêm sem passar por um deles. E um tempo só tem de servir para contas muito diferentes.

**Escolha:** a opção 2.

| Degrau | Níveis | Pontos | Referência | Exemplo |
| --- | --- | --- | --- | --- |
| 1 | `add_1d`, `sub_1d` | 20 | 3 s | 7 + 5 |
| 2 | `mul_table_2_5` | 30 | 3 s | 4 × 7 |
| 3 | `add_no_carry_2d`, `sub_no_borrow_2d` | 40 | 4,5 s | 78 − 35 |
| 4 | `mul_table_6_9`, `mul_table_10_12` | 50 | 4,5 s | 7 × 8 |
| 5 | `div_table` | 60 | 5 s | 56 ÷ 8 |
| 6 | `add_carry_2d`, `sub_borrow_2d` | 70 | 6,5 s | 72 − 38 |
| 7 | `mul_2d_1d`, `div_exact_2d_1d` | 90 | 9 s | 34 × 6 |
| 8 | `add_carry_3d`, `sub_borrow_3d` | 110 | 10 s | 523 − 187 |
| 9 | `div_exact_3d_1d` | 140 | 12 s | 318 ÷ 6 |
| 10 | `mul_near_base_2d` | 170 | 15 s | 49 × 21 |
| 11 | `chain_3step` | 190 | 15 s | 8 × 7 − 19 + 6 |
| 12 | `mul_2d_2d` | 300 | 25 s | 43 × 27 |

- **Mistura de propósito:** no degrau 4, cada conta do 6 ao 9 sai 3,6 vezes mais que uma do 10 ao 12. São as mais difíceis de decorar, e assim a repetição em 5 contas cai de 35% para 8%. `mul_table_2_5` fica separado de `mul_table_6_9`.
- **Ficam de fora:** `add_2d_1d`, `sub_2d_1d`, `add_3d_1d`, `sub_3d_1d`, `add_3d_2d`, `sub_3d_2d`, `add_no_carry_3d`, `sub_no_borrow_3d` e `sub_borrow_round`. São passos entre níveis que já estão aqui, e continuam no Treino.

## Tempos de referência

São estimativas, e não medidas, até haver runs de verdade. Os degraus de soma e subtração usam os tempos do `climb-add-sub@1`, ou o meio entre os dois níveis. Os outros somam as partes da conta e descontam cerca de 1,5 s para cada parte que não se lê nem digita à parte:

- **Tabuada:** lembrar 4 × 7 custa como somar 7 + 5, 3 s. Do 6 ao 12, a resposta demora mais e pode ter três algarismos: 4,5 s. A divisão procura o fator: 5 s.
- **`mul_2d_1d` e `div_exact_2d_1d`:** dois passos de tabuada e um acerto entre eles, como em `add_carry_3d`: 9 s.
- **`div_exact_3d_1d`:** 62% dos resultados têm três algarismos, um passo a mais que `div_exact_2d_1d`: 9 + 3 = 12 s.
- **`mul_near_base_2d`:** 49 × 27 é 50 × 27 (9 s) menos 27 (cerca de 7,5 s): 16,5 − 1,5 = 15 s. Quem não usa o atalho leva o tempo de `mul_2d_2d`.
- **`chain_3step`:** o produto (4 s) e dois passos de dois algarismos, com "vai um" ou empréstimo em quase metade (6 s cada): 16 − 3 = 13 s. Mais 2 s por guardar o parcial: 15 s.
- **`mul_2d_2d`:** 43 × 27 é 43 × 20 (9 s), 43 × 7 (9 s) e uma soma (9 s): 27 − 3 = 24 s. Mais 1 s por guardar o primeiro produto: 25 s. É a estimativa mais incerta, porque a conta tem mais passos.

## Simulação

`npm run simulate`, com 5.000 runs por perfil e a semente `simulate`. O "antes" é o `climb-add-sub@1`, que não muda. Os números são média de pontos e runs que chegam ao topo.

| Perfil | Antes, 8 degraus | Opção 1, 17 degraus | **Opção 2, 12 degraus** | Opção 3, 8 degraus |
| --- | --- | --- | --- | --- |
| Responde sem ler | 6 e 0,0% | 6 e 0,0% | **6 e 0,0%** | 6 e 0,0% |
| Chuta rápido | 323 e 0,0% | 367 e 0,0% | **347 e 0,0%** | 400 e 0,0% |
| Corre, 80% | 1.137 e 0,5% | 1.657 e 0,0% | **1.438 e 0,0%** | 1.702 e 0,5% |
| Equilibrado, 88% | 1.967 e 10,1% | 3.162 e 0,1% | **2.816 e 1,6%** | 3.251 e 10,1% |
| Vai devagar, 90% | 2.163 e 19,7% | 3.776 e 0,5% | **3.354 e 5,0%** | 3.711 e 19,7% |
| Quase perfeito, 97% | 5.408 e 86,4% | 17.717 e 50,6% | **12.938 e 71,2%** | 10.055 e 86,4% |
| Subida sem erro, no tempo de referência | 4 min | 11 min 50 s | **9 min 23 s** | 6 min 55 s |

As três conferências passam em todas as opções. Na opção 1, a do topo passa por pouco: 50,6%, para um mínimo de 50%.

A simulação não vê o nível nem o tempo de referência em segundos: a chance de acerto depende só da posição do degrau, e o tempo é uma parte da referência. Ela compara a duração da run e os pontos, mas não confirma que um degrau é mais difícil que o anterior, nem que 15 s é um bom tempo.

**Exemplo:** quem sobe sem errar, sempre no tempo de referência, leva 5 × 112,5 s = 9 min 23 s de contas, e cerca de 10 minutos com as pausas da tela. Os três últimos degraus são 4 min 35 s disso. O preço é que a sequência só aparece no degrau 11: na simulação, cerca de 1 em cada 7 pessoas que vão devagar e acertam 90% chega lá. Na opção 3, ela aparece no degrau 7, e chega cerca de metade.

**Arquivo exportado:** as áreas novas mudam o formato do histórico, que sobe para `schema` 2. O jogo novo lê o 1 e o 2. Um jogo desatualizado recusa o 2 dizendo que o arquivo é de outra versão, em vez de dizer que é inválido. O custo é recusar também um arquivo novo que só tenha soma e subtração, até a pessoa recarregar a página.

**Quando rever:** com runs de verdade. Se a mediana dos acertos em um nível ficar abaixo de metade da referência, ou bem acima dela, o tempo está errado, e muda em uma versão nova. Também se quase ninguém chegar à sequência. E, se o `climb-add-sub` subir de versão, este cenário deixa de carregar até apontar para a nova: o teste avisa.
