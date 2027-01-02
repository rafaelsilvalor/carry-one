# 0040: O que é medido não pausa, e a tela avisa

**Problema:** no meio de uma run só dava para sair. Para mudar o som, o tema ou o jeito do controle, a pessoa perdia a run. Mas um menu aberto sobre a conta pode virar tempo de graça para pensar.

**Opções:**

1. Parar o tempo em toda run e esconder a conta. Quem já a leu pode resolver com calma.
2. Nunca parar.
3. Parar só no Treino.

**Escolha:** a 3, de Rafael, em 02/01/2027. Na Escalada, no Sprint e no teste de nível, o tempo continua e a tela diz isso. No Treino, ele para.

**Como funciona:**

- Esc, Menu no controle e o X abrem o mesmo menu: continuar, configurações, sair.
- As configurações são o nível Configurações do Início, com as mesmas linhas e teclas (`settingsOf`). Uma opção nova aparece nos dois lugares.
- Onde o tempo corre, o aviso é o título do menu, e segue ao lado de Voltar em todos os níveis das configurações.
- No Treino, a conta some enquanto o menu está aberto e volta a mesma. A pausa sai do tempo da resposta e dos 10 minutos. Isso muda o ADR 0022, que contava o diálogo nos dois.
- Uma tela de run nova não pausa, a menos que diga `canPause`.

**Exemplo:** no Treino, Ana lê a conta por 1 s, abre o menu por 20 s, volta e responde em 2 s. A resposta vale 3 s. No Sprint, com 90 s no relógio, os mesmos 20 s deixam 70.

**Limite:** o Treino também usa o tempo das respostas, para dizer se um nível está dominado. Quem decora a conta e pausa para pensar engana só a si mesmo, porque o Treino não vale recorde.

**Quando rever:** se as respostas dadas depois de uma pausa forem muito mais rápidas que as outras.
