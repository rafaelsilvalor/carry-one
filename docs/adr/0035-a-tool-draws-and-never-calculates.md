# A ferramenta desenha e nunca calcula

**Situação:** Rafael aprovou as três ferramentas para a versão 1.0 em 30/12/2026.

**Problema:** as pessoas quase não usam atalhos de cálculo sozinhas. O jogo quer mostrar que há mais de um caminho sem escolher o caminho nem fazer parte da conta.

**Opções:**

1. Uma ferramenta que sabe a estratégia: separa 47 em 40 e 7, ou propõe 40 no lugar de 38. Ensina mais, mas calcula pela pessoa.
2. Uma só área de rascunho, igual para tudo. É simples, mas não mostra que os caminhos são diferentes.
3. Três desenhos para a mesma lista de números. Cada um lembra um caminho, e quem calcula é a pessoa.

**Escolha:** a opção 3. O núcleo só conhece o nome da ferramenta e quantos lugares ela dá. As teclas, os pontos e a maestria são os mesmos (docs/adr/0034), e por isso ninguém ganha nada por escolher uma delas.

**Exemplo:** em 47 + 38, Ana guarda 70 e 15 com a Casas, 77 e 85 com a Reta, ou 87 e 2 com a Arredondar. Nos três casos, ela ainda precisa digitar 85 e apertar Enter, e a conta fica fora das últimas 20.

**Duas, e uma tecla para trocar:** quem leva duas precisa olhar a conta e decidir. Três ou mais virariam um menu no meio da conta. A troca limpa a tela, porque 70 e 15 não querem dizer nada na Reta, mas a resposta leva tudo o que foi guardado.

**Os números da Reta se movem:** eles ficam em ordem e, quando cabe, na distância que têm entre si. Guardar 500 entre 487 e 503 abre espaço, e isso só acontece quando a pessoa aperta uma tecla. Um lugar fixo para cada um não mostraria qual salto é maior. Como outro número pode parar embaixo do ponteiro, o segundo clique de um clique duplo não vale.

**Os saltos são os da pessoa:** cada um sai da última parada para a que ela acabou de guardar. Ligar todos os vizinhos parecia mais simples, mas em 52 − 7, com 50 e 45 guardados, desenhava um salto de 7 a 45 que ninguém deu. O preço é que contar de 65 até 71 parando em 70 mostra um salto só, até a pessoa guardar outro número.

**O zero da Reta:** na multiplicação, na divisão e na sequência, a linha começa do zero, que não está na conta. Sem ele, não haveria de onde saltar, e ele é igual em todas.

**O nome na dica:** só aparece depois do erro, quando já não ajuda a responder. Antes disso, dizer qual ferramenta serve seria dar o atalho.

**Banco e arquivo:** continuam na versão 4 e no `schema` 6. Eles ganharam os números guardados nesta mesma etapa, e o jogo publicado ainda está antes deles.

**O que não sabemos:** se levar duas ferramentas faz a pessoa trocar de caminho mais vezes. Os números guardados com a ferramenta de cada um permitem medir isso depois, mas só em contas em que algo foi guardado: uma resposta direta não tem ferramenta.

**Quando rever:** ao criar a Balança e a Fatorar, na 1.1, ou se quase ninguém trocar de ferramenta.
