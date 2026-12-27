# A fila de revisão guarda o nível, sem o tipo de erro

**Problema:** o tipo de conta que a pessoa errou volta em 1, 3, 7 e 14 dias. É preciso decidir o que é "o mesmo tipo", porque isso diz quantas revisões existem e fica gravado no aparelho de quem joga.

**Opções:**

1. O nível e o tipo de erro. A fila diz mais sobre o que treinar, mas ninguém gera contas para um tipo de erro: `off_by_one` pode acontecer em qualquer conta, e `unknown` não diz nada. O mesmo nível teria várias revisões ao mesmo tempo, e não ficaria claro quando ele está firme.
2. Só o nível. A fila perde o motivo do erro, mas toda revisão pode ser gerada, e cada nível tem uma data só.

**Escolha:** a opção 2. O gerador já recebe um `skillTag`, e "firme" é uma propriedade do nível. O motivo não se perde: o `errorType` continua em cada resposta guardada.

**Exemplo:** no dia 10, Bia erra três contas de `add_carry_2d`: 47 + 38 = 75 (`missed_carry`), 56 + 27 = 84 (`off_by_one`) e 68 + 14 = 50 (`unknown`). Na opção 1, seriam três revisões no dia 11, com 9 contas certas para passar, e todas mostrariam o mesmo tipo de conta. Na opção 2, é uma revisão, com 3 contas certas.

**Quando rever:** se um gerador passar a criar contas para um tipo de erro, como somas em que o "vai um" cai sempre na dezena.
