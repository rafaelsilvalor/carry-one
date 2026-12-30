# 0026: A água nunca encosta em um texto

O tema Azul tem água em movimento atrás do jogo. O contraste de um texto sobre ela mudaria a cada instante, e a verificação do arquivo não teria como garantir nada.

**Decisão:** `shape` ganha o campo opcional `water`, só com cores. Todo texto que ficaria sobre a água recebe uma placa opaca da cor `bg`, uma faixa ou o painel do resultado. Assim valem os pares de contraste que o arquivo já verifica, no ponto mais claro e no mais escuro do movimento. Um teste no navegador troca a água por uma cor única e procura essa cor entre as letras.

**Desenho:** a água é um shader escrito para este jogo. O protótipo usava uma fórmula conhecida de cáusticas, publicada sem licença para uso comercial, e ela ficou de fora. O shader pinta fora da página, em resolução baixa, e a imagem vai para um canvas só, com a maré e as constantes. Um canvas de WebGL direto na página perdia o começo no Chromium quando os botões cobriam o fim dele. Sem WebGL, ficam as cores paradas do CSS.

**Movimento:** a pessoa escolhe cheio, suave ou parado, e desliga a água ou as constantes só durante a conta. Quem pede menos movimento ao aparelho começa em parado. O movimento continua com a conta aberta porque Rafael achou a tela parada sem vida. O CO-070 vai guardar em cada run o que estava ligado, para medir se atrapalha.

**Exemplo:** depois de um acerto a tela mostra `+30` em uma placa. Se a velocidade foi a máxima, a placa é rosa e uma onda cruza a água. Nenhum texto diz o motivo.

**Quando rever:** se os números do CO-070 mostrarem mais erros com movimento, ou se a água pesar em um computador simples.
