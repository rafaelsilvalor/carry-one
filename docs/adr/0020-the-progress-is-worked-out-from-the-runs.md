# O progresso do Treino sai das runs guardadas

**Situação:** Rafael aprovou a regra para juntar dois aparelhos em 27/12/2026.

**Problema:** o nível, a contagem, os tempos-alvo, os níveis dominados e a fila de revisão precisam sobreviver ao fechar o jogo e passar de um aparelho a outro por arquivo, sem perder treino.

**Opções:**

1. Guardar o progresso pronto, um por aparelho. É rápido de ler, mas dois progressos não se juntam bem: ficar com o mais novo apaga o nível de quem abriu o Treino no celular antes de importar, e juntar as filas esquece erros. Um registro estragado perde tudo.
2. Refazer tudo conta por conta, com as regras de hoje. Não há progresso para estragar, mas uma mudança de regra tiraria níveis dominados, e as contas de dois aparelhos misturadas dariam subidas que ninguém viu.
3. Guardar cada run do Treino com o que ela mudou, e calcular o progresso a partir de todas. Só a fila de revisão se refaz conta por conta.

**Escolha:** a opção 3. Juntar é somar runs, como no ADR 0011, e por isso a ordem das importações não importa. Importar de novo, ou importar um arquivo antigo do mesmo aparelho, não muda nada. O teste inicial e cada oferta aceita também são guardados. As runs entram na ordem em que acabaram:

- **Nível:** segue a pessoa, para cima e para baixo. Uma run que começou atrás do nível conhecido veio de um aparelho desatualizado, e só pode levar para a frente. O teste inicial também.
- **Contagem:** as respostas dos dois aparelhos no mesmo nível se somam, e valem as últimas 20. Só contam as diretas (docs/adr/0034).
- **Dominados:** os de todos os aparelhos. Um nível só deixa de ser dominado se uma run que o conhecia como dominado mediu isso. Um aparelho desatualizado, que nunca soube, não tira o que a pessoa ganhou em outro.
- **Tempo-alvo:** o menor, porque as regras só diminuem esse tempo.
- **Revisão:** refeita com as respostas de todas as runs, inclusive da Escalada e de antes desta mudança. Passar a mesma revisão nos dois aparelhos conta uma vez.

**Exemplo:** no computador, Ana dominou `add_1d` e está em `add_2d_1d`, o 4º nível, com 12 contas na contagem. No dia seguinte, ela abre o Treino no celular sem importar nada, começa do 1º nível, faz 26 contas com um erro, em `add_1d`, e sobe para o 2º. Depois importa o arquivo do computador. Ela fica em `add_2d_1d`, com as 12 contas, e `add_1d` entra na fila de revisão, para o dia depois do erro. Se ficasse o progresso mais novo, ela voltaria ao 2º nível.

**O dia:** cada run guarda o dia do calendário em que começou. Uma run antiga da Escalada só tem o fim em UTC: o dia dela é o do fim menos o tempo das respostas, no fuso do aparelho. Só nesse caso dois aparelhos em fusos diferentes podem marcar a revisão com um dia de diferença.

**A ordem:** o relógio de um aparelho pode voltar. Uma run feita com ele um ano adiantado ficaria sempre por último, e desfaria toda queda e toda revisão feitas depois. Por isso, se uma run acaba antes de outra que já está no aparelho, da Escalada ou importada, ela ganha um `order` logo depois da última. `endedAt` e o dia continuam como o relógio disse. A ordem é dada uma vez, ao guardar, e vai no arquivo: importar não a muda, e o resultado não depende da ordem das importações. Uma run que falhou ao guardar mantém o lugar quando entra mais tarde.

- **Exemplo:** Ana erra `add_2d_1d` com o relógio um ano adiantado, acerta o relógio e erra de novo no dia seguinte. A segunda run entra depois da primeira, e a revisão fica para o dia seguinte ao segundo erro.
- **A revisão marcada com o relógio errado:** se ela está mais longe que o maior intervalo e 2 dias, que são a folga para viagens, vence hoje e vem primeiro. Assim, o nível não some por um ano nem fica atrás de uma fila longa. Uma revisão normal nunca chega a essa distância.
- **O que não se conserta:** entre dois aparelhos que ainda não trocaram arquivos, as runs do que teve o relógio adiantado contam como as mais novas.

**O que pode dar errado:**

- **Registro estragado, do Treino ou da Escalada:** fica guardado, e o progresso sai dos outros. Ele não entra no arquivo exportado, porque um arquivo com erro é recusado inteiro, e o jogo diz quantos ficaram de fora. Um arquivo com uma cópia boa o conserta, desde que ela não tenha menos respostas.
- **Nível que saiu da trilha:** a pessoa fica no último nível conhecido que ainda existe. O que foi guardado do nível continua lá, e volta se ele voltar. Um `skillTag` não pode sumir do código: as runs com ele deixariam de ser lidas.
- **Mesma run com dois tamanhos:** ela pode ser guardada no meio, e fica a que tem mais respostas. Com as mesmas respostas, a que acabou pelo tempo (`time`) substitui a que ficou como deixada no meio (`left`): a pessoa saiu com uma conta aberta depois do tempo, e a run estava inteira.
- **Disco cheio:** o que não coube continua valendo até a página fechar, e entra na próxima vez que der. Exportar leva também o que não coube.
- **Arquivo editado:** alguns limites barram o que o jogo nunca escreve. O nível final precisa ser aquele aonde as subidas e descidas levam. Uma resposta demora no máximo cem anos, porque é medida com a página aberta. Um tempo-alvo tem pelo menos 100 ms, menos do que alguém leva para ler e digitar, e o jogo não oferece menos que isso.

**Banco e arquivo:** o banco passa à versão 2, com um lugar novo para o Treino, e as runs da Escalada não são tocadas. O recorde só lê as runs da Escalada. Um jogo antigo não abre o banco novo: uma aba antiga avisa que não conseguiu guardar até ser recarregada, e voltar a publicar uma versão antiga deixaria o histórico inacessível, sem apagá-lo. A partir desta versão, uma aba que ficou para trás pede para recarregar a página. Por isso, mudar o formato do que é guardado exige subir a versão do banco: sem isso, uma aba antiga trataria as runs novas como estragadas.

O arquivo sobe para o `schema` 3, com a lista `training` e, em cada run da Escalada, o dia e a ordem. O jogo lê o 1, o 2 e o 3. O jogo publicado só lê até o 2: ele diria que o arquivo é inválido se o número não mudasse, e assim diz que o arquivo é de outra versão.

**Quando rever:** se calcular o progresso ficar lento, ou se as regras permitirem aumentar o tempo-alvo ou recomeçar a trilha. Com 500 runs de 100 contas, ler o progresso leva cerca de meio segundo no Node, com um banco simulado.
