# Só a resposta direta conta para a maestria

**Situação:** Rafael aprovou a regra em 29/12/2026.

**Problema:** guardar números na tela ajuda quem começa um nível, mas a meta do jogo é calcular sem papel. Se a conta com apoio valesse igual, a pessoa subiria sem dominar o cálculo de cabeça.

**Opções:**

1. Contar igual. É simples, mas 20 contas com apoio dariam um nível como dominado.
2. Contar como erro. Puniria quem usa a ajuda para aprender, e poderia derrubar a pessoa de nível.
3. Deixar fora das últimas 20, certa ou errada. A pessoa treina com apoio sem risco, e só sobe quando responde direto.

**Escolha:** a opção 3. O erro ainda entra na fila de revisão, porque mostra o que falta treinar, e só acerto direto passa uma revisão.

**Exemplo:** Ana tem 17 certas e no tempo e 2 erradas em `add_carry_2d`. Ela guarda 70 e 15, responde 85 e acerta: continua com 19 contas na contagem. A próxima ela responde direto e acerta: são 18 em 20, e ela sobe.

**O que conta como apoio:** qualquer número guardado naquela conta, mesmo que tenha saído da tela, porque ele já ajudou. Por isso a resposta leva todos, na ordem.

**A vez das revisões:** um acerto com apoio não passa a revisão, e o nível dela continuaria sempre em primeiro. Quem sempre usa apoio veria um só nível e nunca os outros vencidos. Então, no mesmo Treino, ele cede a vez. Esta parte ainda espera a opinião de Rafael, assim como a volta do tipo errado no mesmo Treino, que termina com um acerto mesmo com apoio.

**Ferramenta e desenho:** cada número leva o nome da ferramenta em uso, hoje só `places`. O que foi guardado não sabe como é desenhado, e assim outra ferramenta muda só o desenho e a quantidade de lugares.

**Banco e arquivo:** o banco passa à versão 4 sem mudar nada do que está guardado, para uma aba antiga não tomar os Treinos novos por estragados (docs/adr/0020). O arquivo sobe para o `schema` 6, e os antigos continuam abrindo.

**O que não sabemos:** a pesquisa sobre apoio foi lida só em resumos, e nenhum estudo testou exatamente este caso.

**Quando rever:** se as pessoas ficarem paradas em um nível usando apoio sem perceber por quê, ou quando houver dados para comparar os caminhos.
