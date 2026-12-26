# O tema é só dados, e contraste baixo não carrega

**Problema:** trocar um arquivo deve mudar a aparência inteira. Mas um arquivo mal feito pode deixar a conta ilegível, tocar um som alto demais ou levar CSS e endereços de fora para dentro da página.

**Opções:**

1. Um arquivo CSS por tema. Permite qualquer visual, mas pode esconder a conta, buscar arquivos na internet e mover coisas na tela. Os sons precisariam de outro formato.
2. JSON validado, com aviso quando o contraste é baixo. É seguro, mas um aviso é fácil de ignorar, e quem joga recebe a tela ruim.
3. JSON validado, e contraste baixo recusa o tema.

**Escolha:** a opção 3.

- **Cores:** só `#rrggbb`, uma para cada papel, como `hit` e `muted`.
- **Fontes:** só nomes com letras, números, espaço e hífen. O tema não traz o arquivo da fonte nem um endereço.
- **Sons:** até 6 notas de até 250 ms, com volume até 0,3.
- **Contraste:** 4,5:1 em cada texto, sobre cada fundo em que ele aparece, e 3:1 na linha da conta. A conta grande só precisaria de 3:1, mas usa as mesmas cores dos textos pequenos, `text` sobre `bg`, e por isso fica com 4,5:1. A lista dos pares está em `src/ui/theme/format.ts`.

Um tema recusado não derruba o jogo: entra a Mistura, e os erros dizem o campo, o valor e o limite. A tela lê o tema por propriedades CSS, como `--color-hit`, e nunca escreve uma cor.

O custo: um efeito inédito, como um fundo com textura, pede código uma vez. E uma tela que põe um texto sobre um fundo novo precisa acrescentar o par à lista.

**Exemplo:** na Mistura, `muted` é `#a3c7bd` sobre `#07231f`, com 9,0:1. Trocado por `#3f6b61`, fica com 2,7:1, e o tema é recusado com `colors.muted`, `low_contrast` e o limite 4,5.

**Quando rever:** se temas de outras pessoas pedirem imagens ou fontes próprias, ou se a WCAG trocar a fórmula do contraste.
