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
- Sair no meio encerra a run sem recorde. Nada que é medido pausa: na Escalada, no Sprint e no teste de nível o tempo continua com o menu aberto, e a tela avisa. No Treino, ele para e a conta fica escondida (docs/adr/0040).
- O tempo de resposta vai do aparecimento da conta até o Enter. Não há limite por conta na Escalada.

## Sprint

- **Dificuldade:** cada uma é um cenário, com os níveis dela. Cada conta usa os pontos e o tempo de referência do próprio nível.
- **Contas:** os níveis saem em blocos embaralhados pela semente, cada um uma vez por bloco (docs/adr/0024).
- **Os 2 minutos:** começam quando a primeira conta aparece, e nada os para, nem a resposta certa depois de um erro, nem a aba escondida. Uma resposta dada até o último instante vale. A conta aberta depois disso não conta em nada.
- **Erro:** só zera a sequência.
- **Bônus de acerto:** a partir de 8 respostas, certas ou erradas.
- **Sair** depois dos 2 minutos é uma run inteira. Antes, não vale recorde.

## Pontos

Pontos do acerto = pontos do degrau, ou do nível no Treino e no Sprint, × velocidade × sequência, arredondado para inteiro.

- **Velocidade:** ×1,5 até metade do tempo de referência. Daí cai em linha reta e chega a ×1 no tempo de referência.
- **Sequência:** ×1, com +0,2 a cada 5 acertos seguidos, até ×2. O 5º acerto já vale ×1,2. O erro zera.
- **Bônus no fim da run:** +10% a partir de 90% de acerto, +25% com 100%. No Sprint, pede um mínimo de respostas.
- Os multiplicadores são contados em centésimos inteiros, para dar o mesmo resultado em qualquer aparelho.

| Base | Tempo | Referência | Sequência | Pontos |
| --- | --- | --- | --- | --- |
| 100 | 3 s | 9 s | 10 | 210 |
| 60 | 4,5 s | 6 s | 10 | 105 |
| 60 | 8 s | 6 s | 4 | 60 |
| 120 | 5 s | 11 s | 25 | 360 |

## Resultado da run

- **Tempo típico:** a mediana do tempo de todas as respostas, inclusive as erradas.
- **Ponto fraco:** o nível com menos acertos em proporção na run. No empate, o mais lento em relação ao tempo de referência do degrau dele, ou do próprio nível no Sprint. Assim, uma run sem erros também tem um ponto fraco.
- Sem nenhuma resposta, não há acurácia, tempo típico nem ponto fraco.

## Evolução

A tela que mostra o que a pessoa domina, os tempos dela e os recordes. Só lê o histórico: abrir a tela não muda nada (docs/adr/0032).

- **Níveis:** o nível atual, os dominados e as revisões são os do Treino. As respostas da Escalada e do Sprint entram no tempo e na acurácia de um nível, e nunca na maestria dele.
- **Quais respostas:** as de todas as runs e do teste inicial, inclusive as de runs encerradas no meio.
- **Semana:** 7 dias seguidos, e a última termina hoje. A tela mostra 12.
- **Tempo típico da semana:** a mediana das respostas certas do nível, com 5 certas ou mais.
- **Acurácia da semana:** certas ÷ respondidas do nível, arredondada para baixo, com 5 respostas ou mais. Com menos, a tela diz que faltam contas, e nunca mostra zero.
- **"Você ficou 21% mais rápido":** cada nível é comparado com ele mesmo, as últimas 4 semanas contra as 8 anteriores, com 5 certas ou mais em cada período. O número é a mediana dessas mudanças. Só aparece com 3 níveis ou mais para comparar e com ganho de 1% ou mais.
- **Recordes:** o maior total de cada Escalada e de cada dificuldade do Sprint, e as últimas 10 runs. Só contam runs inteiras com as regras e o motor de hoje.

## Tema

- A pessoa escolhe o tema em Sistema → Configurações → Imagem, e a escolha fica salva naquele navegador.
- **Enquanto a pessoa não escolhe:** Azul se a janela tem 800 × 600 ou mais ao abrir o jogo, e Mistura nas menores.
- Um tema muda cores, letras, sons, efeitos e a forma da tela, e nunca regras, pontos ou recordes. A mesma run vale o mesmo em qualquer tema.
- As faixas, a água e o ângulo do Azul só aparecem em uma janela de 800 × 600 ou mais. Nas menores, ficam as cores e as letras (docs/adr/0025).
- A escolha de tema, som, música, movimento e idioma não vai no histórico exportado. Cada run guarda só o tema e o ângulo com que foi jogada.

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
- **Sobe de nível:** 18 das últimas 20 contas diretas do nível certas e dentro do tempo-alvo.
- **Desce de nível:** menos de 14 certas nas últimas 20 diretas.
- Depois de subir ou descer, a contagem recomeça.
- **Revisão:** o tipo de conta errada volta na mesma sessão, e depois em 1, 3, 7 e 14 dias, com outros números. Cada intervalo conta da última revisão feita, não do primeiro erro: quem passa a revisão de 1 dia no dia 11 revê no dia 14. Três contas certas passam a revisão. Um erro devolve o tipo ao intervalo de 1 dia. Depois dos 14 dias, ele sai da fila.
- Erros de qualquer run entram na fila, e a revisão só acontece no Treino.
- **Tempo-alvo:** parte do tempo no teste inicial. Com o último nível da trilha dominado, o jogo sugere 10% a menos, e a pessoa aceita ou não. Nos outros níveis, não há sugestão: eles só voltam a contar depois de uma queda, e um tempo menor prenderia a pessoa (docs/adr/0021). Nível sem teste começa com o tempo de referência.
- **Maestria** de um nível: a parte das últimas 20 contas diretas certa e no tempo-alvo. Com 90%, está dominado. Depois da revisão de 14 dias, está firme.
- A sugestão de um tempo-alvo menor aparece no fim do Treino, no máximo uma vez.
- Um nível dominado continua mostrado como dominado depois que a pessoa sobe, embora a contagem recomece.
- O Treino mostra pontos e sequência, mas não vale recorde.
- **Os 10 minutos:** não há relógio na tela. Conta a leitura depois de um erro, e não contam o menu aberto nem a aba escondida. A conta aberta quando o tempo acaba é terminada. Sair dela depois dos 10 minutos também conta como run inteira, sem essa conta (docs/adr/0022).
- **Depois de um erro,** o jogo espera a pessoa continuar, e esse tempo não entra na resposta da conta seguinte.
- **Sair:** a qualquer momento, e tudo o que foi respondido vale. Sair sem responder não muda nada.
- **O nível mostrado** antes, no fim e depois do teste é sempre o que vale, calculado do que está guardado. Refazer o teste nunca tira um nível.

## Números guardados

No Treino, em um computador, dá para resolver a conta em etapas: a pessoa digita um número do caminho e o deixa na tela, como 70 e 15 em 47 + 38. Rafael aprovou estas regras em 29/12/2026 (docs/adr/0034).

- **Espaço só guarda.** Ele não responde e não diz se o número está certo, nem quando é a resposta. **Enter** dá a resposta final, e o erro conta como erro.
- **Lugares:** a ferramenta diz quantos são, como está em "Ferramentas". Com os lugares cheios, Espaço não faz nada, e o número continua no campo.
- **Tirar:** Delete tira o último, L limpa todos e clicar em um número tira só ele, mesmo com um clique duplo. Com o campo vazio, Apagar traz o último de volta para corrigir, mas não enquanto a tecla fica apertada.
- **No teclado numérico:** `+` guarda, `−` tira o último, `*` limpa todos e `/` troca de ferramenta.
- **O que fica no histórico:** todos os números guardados na conta, na ordem e com a ferramenta de cada um, inclusive os que saíram da tela.
- **Maestria:** só a resposta direta conta. Uma conta com número guardado, mesmo que ele tenha saído da tela, fica fora das últimas 20, certa ou errada, e por isso não sobe nem desce a pessoa.
- **Revisão:** o erro entra na fila como qualquer outro, e só acerto direto passa uma revisão.
- **Pontos e sequência** são os mesmos da resposta direta.
- Escalada, Sprint e teste inicial não têm números guardados. No celular, o Treino também não.

Rafael confirmou mais dois casos em 30/12/2026:

- Um acerto com número guardado deixa a revisão vencida como estava, e no mesmo Treino ela dá a vez às outras vencidas.
- Um tipo errado que volta no mesmo Treino para de voltar com um acerto, mesmo com número guardado. A revisão do dia seguinte continua marcada.

## Ferramentas

Antes do Treino, em um computador, a pessoa escolhe com que ferramentas vai guardar números: nenhuma, uma ou duas. Rafael aprovou as três em 30/12/2026 (docs/adr/0035).

| Ferramenta | O que mostra | Lugares | 47 + 38 |
| --- | --- | --- | --- |
| Casas (`places`) | um lugar ao lado do outro | um para cada casa do maior número da conta; nenhum se todos têm um algarismo | 70 e 15 |
| Reta (`line`) | os números em ordem sobre uma linha, com um salto até cada um que a pessoa guardou | quatro | 77 e 85 |
| Arredondar (`rounding`) | um lugar para a conta redonda e outro para a diferença | dois | 87 e 2 |

- **Escolha:** uma terceira tira a mais antiga. A escolha volta na próxima visita. Na primeira, vem só a Casas. Com duas, o Treino começa pela que vem antes na tabela.
- **Trocar:** T, `/` ou um clique passa para a outra ferramenta, limpa o rascunho e não mexe no que está digitado. O que já foi guardado continua na resposta. A ferramenta em uso vale também para as próximas contas.
- **A ferramenta não ajuda na conta:** mostra só os números da conta e os que a pessoa guardou, e nunca diz se estão certos nem qual ferramenta serve. A única exceção é o zero da Reta, onde começam a divisão, a multiplicação e a sequência. Ela marca também o primeiro número da soma, os dois da subtração e o dividido da divisão.
- **Todas valem o mesmo:** mesmos pontos, mesma maestria, mesmas teclas.
- **Depois de um erro,** a dica diz o nome da ferramenta que combina com aquele atalho, mesmo para quem não levou nenhuma. No celular, que não tem ferramentas, não diz. Contas de cor, e atalhos que não são de nenhuma das três, não dizem nada.

| Atalho | Ferramenta |
| --- | --- |
| da esquerda para a direita, só as unidades, unidades que somam 10, deixar as unidades de lado, separar em dezena e unidade, dezena vizinha abaixo, separar em partes que dividem | Casas |
| ir até a dezena e seguir, voltar até a dezena e seguir, contar até chegar, um número de cada vez | Reta |
| arredondar e tirar, arredondar e devolver, mais 9, menos 9, dezena vizinha acima | Arredondar |

## Atalhos no erro

Depois de um erro no Treino, a tela diz o que a resposta mostra sobre o erro, quando mostra, e dá um atalho para aquela conta. Rafael aprovou esta tabela em 27/12/2026, e a contagem em 300 − 290 em 28/12/2026. "Ver os passos" pede cada passo no teclado. Um passo errado só mostra o valor certo e segue: não conta como erro nem dá pontos. O que é suposto começa com "Parece que" (docs/adr/0023).

| Níveis | Atalho | Exemplo |
| --- | --- | --- |
| `add_1d` | de cor, até 10, com os vizinhos | 5 + 3 = 8 |
| | completar a dezena | 6 + 9 = 9 + 1 + 5 |
| `add_2d_1d`, `add_3d_1d` | só as unidades | 42 + 5 = 40 + 2 + 5 |
| | completar a dezena | 47 + 8 = 47 + 3 + 5 |
| | mais 9 é mais 10, menos 1 | 47 + 9 = 47 + 10 − 1 |
| `add_no_carry_2d`, `add_carry_2d`, `add_3d_2d` | arredondar e tirar | 47 + 38 = 47 + 40 − 2 |
| | da esquerda para a direita | 42 + 35 = 42 + 30 + 5 |
| `add_no_carry_3d`, `add_carry_3d` | da esquerda para a direita | 478 + 256 = 478 + 200 + 50 + 6 |
| | arredondar, só perto de uma centena | 478 + 297 = 478 + 300 − 3 |
| `sub_1d` | pensar na soma, até 10 | 10 − 8: 8 + 2 = 10 |
| `sub_1d`, `sub_2d_1d`, `sub_3d_1d` | parar na dezena | 52 − 7 = 52 − 2 − 5 |
| | só as unidades | 58 − 3 = 50 + 8 − 3 |
| | abrir uma dezena | 50 − 7 = 40 + 10 − 7 |
| | menos 9 é menos 10, mais 1 | 52 − 9 = 52 − 10 + 1 |
| `sub_no_borrow_2d`, `sub_no_borrow_3d` | da esquerda para a direita | 785 − 342 = 785 − 300 − 40 − 2 |
| `sub_borrow_2d`, `sub_3d_2d`, `sub_borrow_3d` | arredondar e devolver | 523 − 187 = 523 − 200 + 13 |
| | contar até chegar, com os dois perto | 71 − 65 = (70 − 65) + (71 − 70); 300 − 290 = 10, de 290 até 300 |
| | da esquerda para a direita, nas outras | 523 − 241 = 523 − 200 − 40 − 1 |
| `sub_borrow_round` | tirar 1 dos dois | 300 − 148 = 299 − 147 |
| `mul_table_2_5`, `div_table` | sem truque: de cor, com os vizinhos | 4 × 6, 4 × 7, 4 × 8 |
| `mul_table_6_9` | de cor, com apoio no 5 ou no 10 | 7 × 8 = 5 × 8 + 2 × 8 |
| `mul_table_10_12`, `mul_2d_1d`, `mul_2d_2d` | separar dezena e unidade | 34 × 6 = 30 × 6 + 4 × 6 |
| | arredondar para a dezena | 48 × 27 = 50 × 27 − 2 × 27 |
| | vezes 5 é metade, vezes 10 | 34 × 5 = 34 ÷ 2 × 10 |
| `mul_near_base_2d` | dezena vizinha | 49 × 21 = 50 × 21 − 21 |
| `div_exact_2d_1d`, `div_exact_3d_1d` | separar em partes que dividem | 84 ÷ 6 = 60 ÷ 6 + 24 ÷ 6 |
| | arredondar e tirar | 354 ÷ 6 = 360 ÷ 6 − 6 ÷ 6 |
| | por 5 é dobrar e dividir por 10 | 735 ÷ 5 = 735 × 2 ÷ 10 |
| `chain_3step` | juntar os dois últimos | 8 × 7 − 19 + 6 = 8 × 7 − 13 |
| | um número de cada vez | 8 × 7 + 12 − 57 = 56 + 12 − 57 |

Contas com números redondos usam os zeros em qualquer nível: 40 × 7 = 4 × 7 × 10. Um atalho de um nível também aparece em outro quando serve melhor, como 11 × 7 = 10 × 7 + 7.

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
