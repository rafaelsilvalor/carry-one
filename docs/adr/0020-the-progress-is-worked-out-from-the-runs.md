# O progresso do Treino sai das runs guardadas

**Situação:** a regra para juntar dois aparelhos espera o sim de Rafael.

**Problema:** o nível, a contagem, os tempos-alvo, os níveis dominados e a fila de revisão precisam sobreviver ao fechar o jogo e passar de um aparelho a outro por arquivo, sem perder treino.

**Opções:**

1. Guardar o progresso pronto, um por aparelho. É rápido de ler, mas dois progressos não se juntam bem: ficar com o mais novo apaga o nível de quem abriu o Treino no celular antes de importar, e juntar as filas esquece erros. Um registro estragado perde tudo.
2. Refazer tudo conta por conta, com as regras de hoje. Não há progresso para estragar, mas uma mudança de regra tiraria níveis dominados, e as contas de dois aparelhos misturadas dariam subidas que ninguém viu.
3. Guardar cada run do Treino com o que ela mudou, e calcular o progresso a partir de todas. Só a fila de revisão se refaz conta por conta.

**Escolha:** a opção 3. Juntar é somar runs, como no ADR 0011, e por isso a ordem das importações não importa. Importar de novo, ou importar um arquivo antigo do mesmo aparelho, não muda nada. O teste inicial e cada oferta aceita também são guardados. As runs entram na ordem do fim:

- **Nível:** segue a pessoa, para cima e para baixo. Uma run que começou atrás do nível conhecido veio de um aparelho desatualizado, e só pode levar para a frente. O teste inicial também.
- **Contagem:** as respostas dos dois aparelhos no mesmo nível se somam, e valem as últimas 20.
- **Dominados:** os de todos os aparelhos. Um nível só deixa de ser dominado se uma run mediu isso.
- **Tempo-alvo:** o menor, porque as regras só diminuem esse tempo.
- **Revisão:** refeita com as respostas de todas as runs, inclusive da Escalada e de antes desta mudança. Passar a mesma revisão nos dois aparelhos conta uma vez.

**Exemplo:** no computador, Ana dominou `add_1d` e está em `add_2d_1d`, o 4º nível, com 12 contas na contagem. No dia seguinte, ela abre o Treino no celular sem importar nada, começa do 1º nível, faz 26 contas com um erro, em `add_1d`, e sobe para o 2º. Depois importa o arquivo do computador. Ela fica em `add_2d_1d`, com as 12 contas, e `add_1d` entra na fila de revisão, para o dia depois do erro. Se ficasse o progresso mais novo, ela voltaria ao 2º nível.

**O dia:** cada run guarda o dia do calendário em que começou. Uma run antiga da Escalada só tem o fim em UTC: o dia dela é o do fim menos o tempo das respostas, no fuso do aparelho. Só nesse caso dois aparelhos em fusos diferentes podem marcar a revisão com um dia de diferença.

**O que pode dar errado:**

- **Registro estragado:** fica guardado e é contado, e o progresso sai dos outros. Ele não entra no arquivo exportado, porque um arquivo com erro é recusado inteiro. Um arquivo com uma cópia boa o conserta.
- **Nível que saiu da trilha:** a pessoa fica no último nível conhecido que ainda existe. O que foi guardado do nível continua lá, e volta se ele voltar. Um `skillTag` não pode sumir do código: as runs com ele deixariam de ser lidas.
- **Mesma run com dois tamanhos:** ela pode ser guardada no meio, e fica a que tem mais respostas.

**Banco e arquivo:** o banco passa à versão 2, com um lugar novo para o Treino, e as runs da Escalada não são tocadas. O recorde só lê as runs da Escalada. Um jogo antigo não abre o banco novo: uma aba antiga avisa que não conseguiu guardar até ser recarregada, e voltar a publicar uma versão antiga deixaria o histórico inacessível, sem apagá-lo. O arquivo continua no `schema` 2, com a lista `training`: o 2 ainda não foi publicado, e o jogo publicado, que só lê o 1, já o recusa dizendo que é de outra versão.

**Quando rever:** se calcular o progresso ficar lento, ou se as regras permitirem aumentar o tempo-alvo ou recomeçar a trilha. Com 500 runs de 100 contas, ler o progresso leva cerca de meio segundo no Node, com um banco simulado.
