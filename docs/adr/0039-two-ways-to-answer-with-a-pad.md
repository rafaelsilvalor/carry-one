# 0039: Dois jeitos de responder com o controle, e nenhum deles soma

**Problema:** o controle andava pelos menus, mas a conta pedia o teclado. Andar pelas teclas da tela é lento: no computador elas ficam em uma fileira de 12, e do 1 ao 7 são seis toques.

**Opções:** Rafael experimentou três em um protótipo, em 30/12/2026.

1. **Um botão por algarismo.** Escreve da esquerda para a direita, como no teclado.
2. **Soroban nas duas mãos.** A esquerda faz as dezenas e a direita as unidades, de 1 a 4, e o botão de cima de cada mão vale 5.
3. **Peças que somam.** Cada botão tem um valor, e os toques se somam.

**Escolha:** a 1 e a 2, escolhidas em Sistema, Configurações, Controle. A primeira visita usa os algarismos, que não pedem aprendizado. A opção só aparece com um controle ligado.

A 3 ficou de fora porque resolveria a conta: em 47 + 38, lançar 40, 7, 30 e 8 dá 85 sem ninguém calcular. Por isso, no soroban, **um gesto novo na mesma casa substitui o anterior e nunca soma**, e nada passa de uma casa para outra.

**Os botões:**

| Botão | Números | Soroban |
| --- | --- | --- |
| direcional: esquerda, cima, direita, baixo | 1, 2, 3, 4 | 1, 2, 3, 4 das dezenas |
| LB | 5 | 5 das dezenas |
| X, Y, B, A | 6, 7, 8, 9 | 1, 2, 3, 4 das unidades |
| RB | 0 | 5 das unidades |
| LT | apaga um | segurado, a esquerda faz as centenas; um toque rápido diz "mil" |
| View | apaga tudo | apaga tudo |
| RT | responde | responde |
| Menu | sair | sair |

**Exemplo:** para 78, no soroban, a esquerda aperta LB e cima (5 + 2) e a direita RB e B (5 + 3), tudo junto. Para 9.801: 9 com a direita, um toque em LT, LT com 8 na esquerda, e 1 com a direita.

**Como funciona:**

- Uma mão termina o algarismo quando solta todos os botões dela. Assim, dois dedos que não chegam juntos ainda fazem um número só.
- Durante a conta, B é um número e não volta. Menu abre a pergunta de sair, e nela o controle volta a andar como nos menus.
- Quem usa o controle escolhe a ajuda na tela: a **barra**, com os botões no lugar das teclas, o **desenho** das duas metades do controle, **os dois** ou **nenhuma**, para quem já decorou. Trocar de ajuda não move a conta. Teclado, mouse ou toque trazem as teclas de volta.
- No desenho, cada número fica no lugar do botão, e X, Y, B e A têm as cores do Xbox em todos os temas. O botão apertado fica da cor do texto, porque o vermelho já é o B.
- O desenho precisa de uma janela de 800 por 600. Em uma menor, e na ajuda passo a passo do Treino, a barra fica no lugar dele.
- Cada resposta guarda a entrada: `gamepad_digits` ou `gamepad_soroban`.

**Limite:** os recordes ainda não se separam por entrada. Como ela já fica guardada, dá para separar depois sem perder o que foi jogado. Guardar números e trocar de ferramenta continuam só no teclado e no toque.

**Quando rever:** quando houver tempos de verdade nas duas formas, ou se alguém pedir para trocar os botões.
