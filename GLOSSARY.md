# CarryOne

Vocabulário do jogo. O nome em inglês é o que aparece no código.

## Treino

**Área** (`area`):
Um grupo de contas do mesmo tipo: soma, subtração, tabuada, multiplicação, divisão ou sequência.
_Evite_: categoria, módulo

**Nível** (`skill`):
Um tipo de conta bem definido dentro de uma **área**, identificado por um `skillTag`, como `add_carry_2d`.
_Evite_: fase, habilidade genérica

**Trilha** (`track`):
A ordem dos **níveis** no Treino, da primeira soma à multiplicação de dois algarismos. A pessoa está sempre em um deles.
_Evite_: degrau, que é da **Escalada**

**Teste inicial** (`placement`):
As **contas** que encontram o **nível** da **trilha** em que o Treino de uma pessoa começa. É opcional, e não é uma **run**: não tem pontos nem recorde.
_Evite_: prova, nivelamento

**Aquecimento** (`warmUp`):
A **conta** de um **nível** que a pessoa já passou na **trilha**.
_Evite_: revisão

**Conta** (`question`):
Uma pergunta de um **nível**, com um enunciado e uma resposta certa.
_Evite_: exercício, problema

**Oferta** (`offer`):
A sugestão de um **tempo-alvo** menor, no fim de uma **run** de Treino que dominou o último **nível** da **trilha**. A pessoa aceita ou não.
_Evite_: desafio, promoção

**Atalho** (`shortcut`):
Outra forma de escrever a mesma **conta**, mais fácil de fazer de cabeça, como 49 × 21 = 50 × 21 − 21. Aparece depois de um erro no Treino.
_Evite_: truque, macete

**Passo** (`step`):
Uma conta pequena no caminho de um **atalho**. Pode ser digitada, e não vale pontos nem conta como erro.
_Evite_: conta, etapa

**Número guardado** (`kept`):
Um número do caminho que a pessoa deixa na tela enquanto resolve uma **conta** no Treino, como 70 em 47 + 38. O jogo não diz se ele está certo.
_Evite_: pedaço, resposta parcial; passo, que é do **atalho**

**Lugar** (`slot`):
O espaço na tela para um **número guardado**. A **ferramenta** diz quantos há.
_Evite_: campo, que é onde se digita

**Ferramenta** (`tool`):
O que dá os **lugares** e o desenho dos **números guardados**: Casas (`places`), Reta (`line`) ou Arredondar (`rounding`). A pessoa leva até duas para o Treino.
_Evite_: atalho, estratégia, arsenal

**Resposta direta** (`isDirect`):
A resposta dada sem nenhum **número guardado** naquela **conta**, nem um que já saiu da tela. Só ela conta para a **maestria** e passa uma **revisão**.
_Evite_: resposta de cabeça

**Maestria** (`mastery`):
A parte das últimas 20 **respostas diretas** de um **nível** que saiu certa e dentro do **tempo-alvo**.
_Evite_: pontos, score

**Tempo-alvo** (`targetTime`):
O tempo pessoal que a pessoa tenta bater em um **nível**. Mede a **maestria**, nunca dá pontos.
_Evite_: tempo de referência

**Ponto fraco** (`weakPoint`):
O **nível** em que a pessoa foi pior em uma **run**: menos acertos e, no empate, mais lento. No Treino, é o nível da trilha em que ela está.
_Evite_: dificuldade

**Revisão** (`review`):
A volta de um **nível** em que a pessoa errou, em um dia marcado. Só acontece no Treino.
_Evite_: repetição

**Firme** (`firm`):
O **nível** que passou a última **revisão** e não teve erro depois dela.
_Evite_: dominado, que é da **maestria**

## Jogo

**Run** (`run`):
Uma série de **contas** com começo, fim e placar. Os tipos são Escalada, Sprint e Treino.
_Evite_: partida, sessão

**Escalada** (`climb`):
**Run** que começa fácil e sobe **degrau** por **degrau**.

**Sprint** (`sprint`):
**Run** de 2 minutos em uma **dificuldade** escolhida, com relógio na tela.

**Dificuldade** (`difficulty`):
Cada um dos **cenários** do Sprint: Leve, Média e Difícil. No arquivo, é o número que põe os cenários em ordem.
_Evite_: nível, que é um tipo de **conta**

**Recorde** (`record`):
O maior total de uma pessoa em um **cenário**, entre as **runs** inteiras com as mesmas regras. O Treino não tem.
_Evite_: melhor marca, ranking

**Degrau** (`rung`):
Uma parada da **Escalada**, com um ou mais **níveis**, seus pontos e seu **tempo de referência**.
_Evite_: nível, fase

**Tempo de referência** (`refMs`):
O tempo de um **degrau**, ou de um **nível** no Treino e no Sprint, igual para todas as pessoas. Decide os pontos de velocidade.
_Evite_: tempo-alvo

**Sequência** (`streak`):
Acertos seguidos em uma **run**. Um erro zera.
_Evite_: combo

**Cenário** (`scenario`):
Um arquivo só de dados com todas as regras de uma **run**.
_Evite_: modo, configuração

**Impressão digital** (`fingerprint`):
Um código curto calculado das regras de um **cenário**, já com a herança resolvida. Muda quando uma regra muda, e não muda com o nome nem com a descrição.
_Evite_: hash, assinatura

**Tema** (`theme`):
Um arquivo só de dados com a aparência e os sons. A pessoa escolhe um nas Configurações, e ele nunca muda regras.
_Evite_: skin

**Forma** (`shape`):
A parte opcional de um **tema** com as cores das **faixas** e da **listra** e as **inclinações** que a pessoa pode escolher.
_Evite_: layout, desenho

**Faixa** (`band`):
A cor larga atrás da **conta** ou da resposta, que sai do lado esquerdo da tela.
_Evite_: barra, placa

**Listra** (`stripe`):
A cor larga do lado direito da tela, atrás de tudo. As **faixas** terminam na borda dela.
_Evite_: faixa

**Início** (`start`):
A primeira tela, de onde a pessoa chega a tudo pelo **menu**: as **runs**, a **Evolução**, as preferências e o **histórico**.
_Evite_: tela inicial, home

**Histórico** (`history`):
As **runs** e os testes iniciais guardados no navegador, que a pessoa leva a outro aparelho em um arquivo. As preferências ficam de fora.
_Evite_: backup, dados

**Menu** (`menu`):
As linhas do **Início**, um **nível do menu** por vez. Em um tema com **água**, a linha marcada tem uma **cena** ao lado.
_Evite_: tela inicial

**Nível do menu** (`level`):
Um grupo de linhas que aparecem juntas, como Arcade ou Configurações. A pessoa entra nele e volta.
_Evite_: página, aba; nível sozinho, que é o do Treino

**Marca** (`mark`):
A linha do **menu** em que a pessoa está. É também onde fica o foco do teclado.
_Evite_: cursor, seleção

**Jeito do controle** (`padWay`):
Como a pessoa escreve números com um controle: **Números**, um botão para cada um, ou **Soroban**, uma mão para cada **casa**. Nenhum dos dois soma.
_Evite_: modo, que é o do jogo; soroban para a **ferramenta** Casas

**Ajuda do controle** (`padGuide`):
O que a conta mostra a quem usa um controle: a **barra** dos botões, o **desenho** das duas metades, os dois ou nada.
_Evite_: dica; ajuda sozinha, que é a que vem depois do erro

**Tamanho dos botões** (`padSize`):
Como o **desenho** do controle mostra os botões: **maiores**, para ler os números, ou no **tamanho real**.
_Evite_: escala, zoom

**Pausa** (`canPause`):
O menu aberto no meio do **Treino**, com o tempo parado. Nas **runs** medidas o menu abre, mas não é uma pausa.
_Evite_: pausa para o menu da Escalada, do Sprint ou do teste

**Evolução** (`evolution`):
A tela com os **níveis** dominados, o tempo e a acurácia de cada um por semana, e os **recordes**. Ela só lê o **histórico**: nada é guardado para ela.
_Evite_: estatísticas, painel, progresso

**Cena** (`scene`):
O desenho da linha marcada do **menu**: até onde a pessoa chegou, como a escada da Escalada, ou uma ideia em barras. As regras estão em `docs/visual-language.md`.
_Evite_: ilustração

**Música** (`music`):
O que toca em cada tela enquanto a pessoa quiser, com botão e volume só dela.
_Evite_: som, que é a resposta a um acerto ou a um erro; faixa, que é a forma atrás da conta

**Água** (`water`):
A parte opcional da **forma** com as cores do fundo em movimento. Ela enche a **listra** com os acertos seguidos e esvazia no erro.
_Evite_: mar, fundo animado

**Constante** (`constant`):
Um número com nome próprio, como π, que sobe na **listra**. O valor dele define como ele se move. No resultado, um clique troca a constante por um **crédito**.
_Evite_: bolha, símbolo

**Crédito** (`credit`):
O nome de alguém cuja obra aberta está no jogo, com o endereço dela.
_Evite_: autor, placa

**Movimento** (`motion`):
A escolha da pessoa sobre o que se move atrás do jogo: cheio, suave ou parado, e se a **água** e as **constantes** continuam durante a **conta**.
_Evite_: animação

**Inclinação** (`tilt`):
O jeito como as **faixas** inclinam, com ou sem os números. Na tela, chama-se "Ângulo".
_Evite_: rotação
