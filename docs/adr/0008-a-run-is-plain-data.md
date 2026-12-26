# A run é só dados, e a lista de contas se refaz da semente

**Problema:** a lista de contas de um degrau não tem fim. A run precisa saber em que ponto dela está, e a tela, o simulador e os testes precisam guardar e comparar a run.

**Opções:**

1. Guardar a lista aberta dentro da run. Pedir a próxima conta é rápido, mas a lista muda quando alguém lê. Duas respostas a partir da mesma run dariam contas diferentes, e o React pode calcular duas vezes o mesmo passo.
2. Sortear de antemão muitas contas por degrau. A run vira dados, mas fica grande, e um dia a pessoa erra mais do que o previsto.
3. Guardar só a semente, o degrau e as respostas. A cada resposta, a lista do degrau se refaz desde o começo, até a conta seguinte.

**Escolha:** a opção 3. Cada resposta devolve uma run nova e não muda a anterior. O custo é sortear de novo as contas já vistas no degrau, que são poucas.

**Exemplo:** Bia está no degrau 3, com 3 acertos e 1 erro nele. A próxima conta é a 5ª da lista: o jogo sorteia 5 contas e mostra a última. Se a mesma resposta for calculada duas vezes, a conta seguinte é a mesma.

**Quando rever:** se um cenário tiver degraus com milhares de contas, ou se `npm run simulate` ficar lento por causa disso.
