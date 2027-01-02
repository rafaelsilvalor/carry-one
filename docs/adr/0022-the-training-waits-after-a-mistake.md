# O Treino espera depois do erro, e a leitura conta nos 10 minutos

**Situação:** decidido em 27/12/2026 ao montar a tela do Treino. Rafael confirmou em 28/12/2026.

**Mudou em 02/01/2027:** o menu aberto no meio do Treino para o tempo da conta e os 10 minutos (docs/adr/0040). O resto vale.

**Problema:** o Treino mostra uma dica depois do erro e não tem relógio na tela. É preciso dizer de quem é o tempo de ler a dica, o do diálogo de sair e o da aba escondida.

**Escolha:**

- **Depois do erro, o jogo espera a pessoa continuar.** Na Escalada, a conta certa fica 2,2 s, porque não há o que ler. Esse tempo não entra na resposta da conta seguinte, que só começa a contar quando aparece.
- **O diálogo de sair aberto sobre um acerto ou um erro também segura a próxima conta.** Aberto sobre uma conta, o tempo da resposta corre, como na Escalada: parar o relógio deixaria pensar sem pressa. O aviso do diálogo diz isso.
- **Os 10 minutos contam tudo o que a pessoa passou com a tela aberta,** inclusive a dica e o diálogo. A regra é "em 10 minutos", e a simulação do ADR 0021 também conta o tempo de ler. Se a dica não contasse, uma sessão com muitos erros passaria muito dos 10 minutos sem aviso.
- **A aba escondida não conta.** A pessoa não está treinando, e voltaria para uma run já no fim.
- **Uma conta aberta quando o tempo acaba é terminada.** O fim só é visto ao responder, então a leitura depois de um erro nunca é cortada. Quem prefere sair nessa hora fez a run inteira: ela é guardada como `time`, e só a conta aberta fica de fora.

**Exemplo:** Ana erra aos 9 min 50 s e lê a dica por 30 s. A conta seguinte aparece aos 10 min 20 s, ela responde em 3 s, e a run termina com essa resposta valendo 3 s.

**Pedir ao navegador para guardar os dados:** o pedido só aparece no fim de uma run, nunca sobre uma conta. Uma run guardada no meio é igual a uma que a pessoa deixou, então nenhuma das duas conta como a primeira. Quem sempre sai antes dos 10 minutos pode receber o pedido mais de uma vez, até terminar uma run.

**Quando rever:** se as pessoas passarem boa parte dos 10 minutos lendo dicas.
