# Um tipo de conta sem tratamento não compila

**Problema:** o jogo começa com contas simples e depois recebe fórmulas e gráficos. Quem acrescentar um tipo novo precisa descobrir todos os lugares que têm de tratá-lo.

**Opções:**

1. Um `default` que trata o desconhecido. Nada quebra, mas a falha aparece só com o jogo aberto.
2. Uma classe por tipo, cada uma com os seus métodos. O compilador cobra os métodos, mas a conta deixa de ser só dados e fica difícil de guardar em JSON.
3. Tipos separados por `kind`, com `switch` sem `default`. O compilador acusa cada função que esqueceu o tipo novo, e a conta continua sendo só dados.

**Escolha:** a opção 3. O custo é ter de tratar o tipo novo em todos os lugares de uma vez.

**Exemplo:** para aceitar 3,14 como resposta de π, entra `{ kind: 'approx_number', value: 3.14159, tolerance: 0.01 }` em `AnswerSpec`. Na hora, `checkAnswer` deixa de compilar com o erro TS2366, porque pode terminar sem devolver nada. Com um `default` que devolve `wrong`, 3,14 seria marcado como erro, sem aviso.

**Quando rever:** se o mesmo `switch` aparecer em muitos lugares e cada tipo novo exigir mudanças demais.
