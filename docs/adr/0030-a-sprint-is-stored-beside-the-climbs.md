# 0030: O Sprint é guardado junto das Escaladas

**Problema:** o Sprint precisa de recorde, exportação e revisão dos erros, sem mudar o que já está no aparelho e sem ser contado como Escalada nem como Treino.

**Opções:**

1. Um lugar novo no banco, só do Sprint. Separa tudo, mas repete o índice dos recordes e a ordem das runs.
2. O lugar do Treino. Ele não tem recorde, e um Sprint passaria a contar como Treino começado.
3. O lugar das Escaladas, com `kind: 'sprint'`. As Escaladas continuam sem `kind`, e o índice dos recordes já serve.

**Escolha:** a opção 3. O recorde continua separado por cenário, versão, impressão digital e motor, como no ADR 0011, então cada dificuldade tem o seu.

- **Banco:** passa à versão 3 sem mudar nenhum lugar. O número só impede que uma aba antiga abra o banco e trate os Sprints como runs estragadas. Ela pede para recarregar a página.
- **Arquivo:** sobe para o `schema` 5, com os Sprints em uma lista própria, `sprints`. Assim, um erro no arquivo aponta o campo certo. O jogo lê do 1 ao 5.
- **Revisão:** os erros entram na fila do Treino, como os da Escalada. Um acerto no Sprint não passa uma revisão.
- **Uma run só entra inteira:** diferente do Treino, ela não é guardada no meio. Fechar a página durante os 2 minutos perde a run, como na Escalada.

**Exemplo:** um aparelho com 40 Escaladas abre o jogo novo, e as 40 continuam iguais. Um Sprint na Leve com 1.500 pontos vira o recorde da Leve. O da Média continua vazio, e o da Escalada não muda.

**Quando rever:** se o Sprint passar a ser guardado no meio, ou se houver uma run nova que valha recorde.
