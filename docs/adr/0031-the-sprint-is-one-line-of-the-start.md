# 0031: O Sprint é uma linha do Início, e o relógio dele não para

**Problema:** com o Sprint, o Início passaria de quatro para sete linhas no Azul, contando Ajustes, e o ADR 0027 pede no máximo seis. E é a primeira run com relógio, em um jogo em que nada muda durante a conta.

**No Início:** o Sprint é uma linha só. As dificuldades aparecem quando ele está escolhido, cada uma com o próprio recorde, e a última escolhida volta marcada. No Azul, elas são a cena do Sprint, ao lado da água, com a duração da run por cima. Para cima e para baixo anda entre as linhas, e no Azul os lados trocam a dificuldade.

**O relógio:**

- Conta do primeiro instante em que a primeira conta aparece, e nada o para: nem a aba escondida, nem a pergunta para sair. A Escalada e o Treino continuam sem contar o tempo com a aba escondida.
- Cada algarismo tem lugar fixo, e a cor não muda no fim.
- Um leitor de tela pode ler o relógio quando quiser, e só ouve o tempo aos 60, 30 e 10 segundos.
- Quem decide se acabou é o núcleo. A tela só diz quanto tempo passou.

**No fim:** a conta aberta some e não conta. Um Enter atrasado vai direto ao Resultado, sem mostrar de novo o aviso da resposta anterior, e o Resultado ignora teclas nos primeiros 0,6 s. Se o tempo acaba com o aviso de uma resposta na tela, o aviso segue até o fim, e só então vem o Resultado.

**Exemplo:** faltam 3 s, e a pessoa erra. A resposta certa fica 2,2 s, a próxima conta aparece com 0,8 s de relógio e some no fim, sem contar como erro.

**O que não se garante:** em alguns aparelhos, o relógio do navegador para quando o aparelho dorme, e o Sprint para com ele.

**Quando rever:** se houver mais de três dificuldades, ou se a Evolução precisar de uma linha no Início.
