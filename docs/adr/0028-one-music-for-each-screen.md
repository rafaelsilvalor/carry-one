# 0028: Uma música por tela, em arquivos cortados para repetir

Rafael escolheu uma música para cada tela. Inteiras, elas pesam muito mais do que o jogo, e um arquivo MP3 comum dá um pulo ao repetir.

**Decisão:** `src/ui/music/player.ts` toca uma música por vez, com o áudio do navegador. A tela diz qual quer (`play('climb')`), e o módulo cuida do resto: espera o primeiro toque, baixa só aquele arquivo, passa de uma para a outra em 1,2 s e pausa com a aba escondida. A música da tela anterior segue até a nova chegar. Sem rede, a tela fica em silêncio e o jogo continua.

**Como repetir sem pulo:** cada arquivo toca do começo até `loopEnd` e volta para `loopStart`, em pontos que soam iguais. Os últimos 60 ms antes de `loopEnd` já se misturam com o que vem antes de `loopStart`. Depois de `loopEnd` há meio segundo igual ao que segue `loopStart`, porque cada navegador acrescenta um silêncio de tamanho próprio no começo de um MP3.

**Formato:** MP3 de 112 kbps em estéreo, que todo navegador lê, com volume igualado em -18 LUFS para os sons de acerto continuarem na frente. Cada arquivo tem de 1 a 2,1 MB.

**Onde toca:** em todos os temas. Música não é parte do tema, porque a escolha é por tela.

**Licença:** só CC BY ou CC0. Faixa com NC fica fora: o repositório é aberto e o jogo pode ter fim comercial um dia. Cada uma entra em `src/ui/credits/credits.ts` e em `THIRD_PARTY_NOTICES.md`, e um teste compara os dois.

**Quando rever:** se a memória pesar em celulares, porque cada música aberta ocupa até 58 MB.
