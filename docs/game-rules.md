# Regras do jogo

O que o jogo faz, em um lugar só. Os números ficam nos cenários; aqui está o que eles significam. Os termos estão em [GLOSSARY.md](../GLOSSARY.md).

## Runs

| Run | Começa e sobe | Acaba | Vale recorde |
| --- | --- | --- | --- |
| Escalada | no degrau 1, e sobe com 5 acertos no degrau, seguidos ou não | no 3º erro ou ao completar o último degrau | sim |
| Sprint | fica na dificuldade escolhida | em 2 minutos; a conta em andamento não vale | sim |
| Treino | no ponto fraco, e se adapta à pessoa | em 10 minutos | não |

- Cada degrau tem uma lista fixa de contas, tirada da semente. Quem erra recebe a próxima da mesma lista. Assim, duas pessoas com a mesma semente veem as mesmas contas.
- Cada run nova usa outra semente. Só o Treino depende de quem joga.
- Sair no meio encerra a run sem recorde. Não há pausa nas que valem recorde.
- O tempo de resposta vai do aparecimento da conta até o Enter. Não há limite por conta na Escalada.

## Pontos

Pontos do acerto = pontos do degrau × velocidade × sequência, arredondado para inteiro.

- **Velocidade:** ×1,5 até metade do tempo de referência. Daí cai em linha reta e chega a ×1 no tempo de referência.
- **Sequência:** ×1, com +0,2 a cada 5 acertos seguidos, até ×2. O 5º acerto já vale ×1,2. O erro zera.
- **Bônus no fim da run:** +10% a partir de 90% de acerto, +25% com 100%.
- Os multiplicadores são contados em centésimos inteiros, para dar o mesmo resultado em qualquer aparelho.

| Base | Tempo | Referência | Sequência | Pontos |
| --- | --- | --- | --- | --- |
| 100 | 3 s | 9 s | 10 | 210 |
| 60 | 4,5 s | 6 s | 10 | 105 |
| 60 | 8 s | 6 s | 4 | 60 |
| 120 | 5 s | 11 s | 25 | 360 |

## Resultado da run

- **Tempo típico:** a mediana do tempo de todas as respostas, inclusive as erradas.
- **Ponto fraco:** o nível com menos acertos em proporção na run. No empate, o mais lento em relação ao tempo de referência do degrau dele. Assim, uma run sem erros também tem um ponto fraco.
- Sem nenhuma resposta, não há acurácia, tempo típico nem ponto fraco.

## Teste inicial

- Encontra o nível em que o Treino começa. É opcional: sem ele, o Treino começa no primeiro nível.
- Segue a trilha do Treino desde o começo, com 5 contas por nível, e para no primeiro nível com menos de 4 certas. As 5 contas aparecem sempre, mesmo quando já não dá para passar.
- O Treino começa no nível em que o teste parou. Quem passa por todos começa no último.
- Um nível com 4 ou 5 certas ganha tempo-alvo: 90% da mediana do tempo das certas, e nunca menos que o tempo de referência (docs/adr/0021). O nível em que o teste parou fica com o tempo de referência.
- Sair no meio guarda os níveis completos, e o Treino começa no nível em que a pessoa saiu. Fechar a aba vale o mesmo.
- É oferecido antes do primeiro Treino e pode ser pulado. Quem já treinou pode fazer ou refazer: o teste só leva para a frente.
- Não dá pontos nem recorde, e não conta para a maestria. Os erros entram na fila de revisão, inclusive os do nível que ficou pela metade.

## Treino, revisão e maestria

- **Mistura:** cerca de 60% do ponto fraco, 30% de erros recentes e 10% de aquecimento.
- **Trilha:** no Treino, o ponto fraco é o nível da trilha em que a pessoa está. Subir vai para o próximo, descer volta para o anterior. A ordem dos 27 níveis está em `scenarios/training.json`.
- **De onde sai cada parte:** os erros recentes são primeiro o tipo errado no próprio Treino, depois as revisões vencidas, da mais atrasada para a menos. O aquecimento é de um nível já passado na trilha. Se faltar uma dessas partes, a vaga vai para o nível atual. O tipo errado no Treino volta, do erro mais antigo para o mais novo, até a pessoa acertar em uma dessas voltas.
- **Sobe de nível:** 18 das últimas 20 contas do nível certas e dentro do tempo-alvo.
- **Desce de nível:** menos de 14 certas nas últimas 20.
- Depois de subir ou descer, a contagem recomeça.
- **Revisão:** o tipo de conta errada volta na mesma sessão, e depois em 1, 3, 7 e 14 dias, com outros números. Cada intervalo conta da última revisão feita, não do primeiro erro: quem passa a revisão de 1 dia no dia 11 revê no dia 14. Três contas certas passam a revisão. Um erro devolve o tipo ao intervalo de 1 dia. Depois dos 14 dias, ele sai da fila.
- Erros de qualquer run entram na fila, e a revisão só acontece no Treino.
- **Tempo-alvo:** parte do tempo no teste inicial. Com o último nível da trilha dominado, o jogo sugere 10% a menos, e a pessoa aceita ou não. Nos outros níveis, não há sugestão: eles só voltam a contar depois de uma queda, e um tempo menor prenderia a pessoa (docs/adr/0021). Nível sem teste começa com o tempo de referência.
- **Maestria** de um nível: a parte das últimas 20 contas certa e no tempo-alvo. Com 90%, está dominado. Depois da revisão de 14 dias, está firme.
- A sugestão de um tempo-alvo menor aparece no fim do Treino, no máximo uma vez.
- Um nível dominado continua mostrado como dominado depois que a pessoa sobe, embora a contagem recomece.
- O Treino mostra pontos e sequência, mas não vale recorde.
- **Os 10 minutos:** não há relógio na tela. Contam a leitura depois de um erro e o diálogo de sair, e não conta a aba escondida. A conta aberta quando o tempo acaba é terminada. Sair dela depois dos 10 minutos também conta como run inteira, sem essa conta (docs/adr/0022).
- **Depois de um erro,** o jogo espera a pessoa continuar, e esse tempo não entra na resposta da conta seguinte.
- **Sair:** a qualquer momento, e tudo o que foi respondido vale. Sair sem responder não muda nada.
- **O nível mostrado** antes, no fim e depois do teste é sempre o que vale, calculado do que está guardado. Refazer o teste nunca tira um nível.

## Níveis

Resultado sempre inteiro e maior que zero. Divisão sempre exata.

Uma soma é `carry` quando alguma coluna chega a 10, mesmo que seja só a primeira, como em 72 + 65. Nos outros casos, é `no_carry`. Assim, toda soma de dois números de um a três algarismos cabe em um nível.

Níveis de soma com dois tamanhos no nome, como `add_3d_2d`, misturam contas com e sem "vai um". Neles, a ordem dos números varia: o menor pode vir à esquerda ou à direita, como em 478 + 56 e 56 + 478, e a semente decide.

Uma subtração é `borrow` quando alguma coluna precisa de empréstimo, e `no_borrow` nos outros casos. `sub_borrow_round` parte de uma centena inteira. `sub_1d` desfaz uma soma de `add_1d`, e por isso vai até 18 − 9. Níveis com dois tamanhos no nome, como `sub_3d_2d`, misturam contas com e sem empréstimo.

Na tabuada, os dois números vão de 2 a 12, e a ordem varia: saem 4 × 7 e 7 × 4. Contas com 0 e 1 ficam de fora, porque não treinam nada. O nível sai destas perguntas, nesta ordem (docs/adr/0012):

1. Tem um 10, 11 ou 12? É `mul_table_10_12`, como 12 × 7 e 3 × 10. São 57 contas.
2. O menor número vai até 5? É `mul_table_2_5`, como 4 × 7 e 5 × 9. São 48 contas.
3. Senão, os dois vão de 6 a 9, e é `mul_table_6_9`, como 7 × 8 e 6 × 6. São 16 contas.

Na multiplicação, a ordem dos números também varia, e toda conta do nível tem a mesma chance de sair:

- `mul_2d_1d` multiplica um número de 10 a 99 por um de 2 a 9, como 34 × 6 e 6 × 34. O 1 fica de fora, como na tabuada. São 1.440 contas, e 48 delas também são de `mul_table_10_12`, como 12 × 7.
- `mul_near_base_2d` multiplica dois números de 10 a 99, com pelo menos um a 1 de distância de uma dezena, ou seja, terminado em 1 ou 9, como 49 × 21 e 49 × 27 (docs/adr/0014). São 2.916 contas.
- `mul_2d_2d` multiplica quaisquer dois números de 10 a 99, como 43 × 27. São 8.100 contas, e todas as de `mul_near_base_2d` estão entre elas. Nove também são de `mul_table_10_12`, como 12 × 12, e cinco dessas têm um 11 e são também de `mul_near_base_2d`, como 11 × 12.

Uma divisão desfaz uma multiplicação, e por isso é sempre exata. O divisor nunca é 1, e o resultado é sempre maior que 1:

- `div_table` desfaz a tabuada: o divisor e o resultado vão de 2 a 12, como em 56 ÷ 8 e 56 ÷ 7. São 121 contas.
- `div_exact_2d_1d` divide um número de dois algarismos por um de 2 a 9, com resultado de dois algarismos, como em 84 ÷ 6. São 106 contas.
- `div_exact_3d_1d` divide um número de três algarismos por um de 2 a 9, como em 318 ÷ 6. São 1.645 contas.

Os dois últimos dividem com `div_table` as contas com resultado 10, 11 ou 12 que cabem nos dois, como 72 ÷ 6 e 108 ÷ 9 (docs/adr/0015).

Uma sequência `chain_3step` começa por um produto de dois números de 2 a 9 e segue com duas somas ou subtrações de números de 2 a 99. Depois da multiplicação, todo resultado é 10 ou mais, inclusive o final: 3 × 4 − 2 + 5 cabe, e 3 × 4 − 3 + 5 não. São 1.170.978 contas, e nenhuma pertence a outro nível (docs/adr/0016).

| Área | Níveis | Etapa |
| --- | --- | --- |
| Soma | `add_1d` 7 + 5, `add_2d_1d` 47 + 8, `add_no_carry_2d` 42 + 35, `add_carry_2d` 47 + 38, `add_3d_1d` 478 + 6, `add_3d_2d` 478 + 56, `add_no_carry_3d` 421 + 356, `add_carry_3d` 478 + 256 | 2 |
| Subtração | `sub_1d` 13 − 7, `sub_2d_1d` 52 − 7, `sub_3d_1d` 523 − 7, `sub_no_borrow_2d` 78 − 35, `sub_borrow_2d` 72 − 38, `sub_3d_2d` 523 − 87, `sub_no_borrow_3d` 785 − 342, `sub_borrow_round` 300 − 148, `sub_borrow_3d` 523 − 187 | 2 |
| Tabuada | `mul_table_2_5` 4 × 7, `mul_table_6_9` 7 × 8, `mul_table_10_12` 12 × 7 | 3 |
| Multiplicação | `mul_2d_1d` 34 × 6, `mul_near_base_2d` 49 × 21, `mul_2d_2d` 43 × 27 | 3 |
| Divisão | `div_table` 56 ÷ 8, `div_exact_2d_1d` 84 ÷ 6, `div_exact_3d_1d` 318 ÷ 6 | 3 |
| Sequência | `chain_3step` 8 × 7 − 19 + 6 | 3 |
