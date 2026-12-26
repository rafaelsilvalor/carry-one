# Importar só acrescenta, e o recorde compara só regras iguais

**Problema:** Rafael treina no computador e no celular, sem servidor. Juntar os históricos por arquivo não pode apagar um treino, repetir uma run nem comparar pontos de regras diferentes.

**Opções para juntar:**

1. Trocar o histórico do aparelho pelo do arquivo. É simples, mas perde o que só existe no aparelho.
2. Juntar pelo identificador da run e, se o conteúdo for diferente, ficar com o do arquivo. Um arquivo editado à mão mudaria o passado.
3. Juntar pelo identificador e, se o conteúdo for diferente, ficar com o que já está guardado e avisar.

**Opções para o recorde:**

1. Comparar por `id` e `version`. Se alguém mudar uma regra e esquecer de aumentar a versão, o recorde fica injusto.
2. Comparar por `id`, `version`, impressão digital e versão do motor. Uma mudança esquecida começa um recorde novo.

**Escolha:** a opção 3 para juntar e a opção 2 para o recorde. O arquivo é conferido inteiro antes de gravar, e tudo entra em uma transação só: ou entra tudo, ou nada. A conferência inclui as contas: o total é a soma dos pontos e do bônus, e os acertos e erros são os das respostas. Isso barra um arquivo estragado ou editado sem cuidado, não uma falsificação bem feita. A semente fica guardada, mas não separa recordes, porque cada run usa outra. No empate, vale a run mais antiga. Nenhuma run é apagada: a que não se compara continua no histórico.

**Exemplo:** o computador tem as runs A e B, e o celular tem B e C. O celular importa o arquivo do computador: A entra, B já existia, e ficam 3 runs. Importar de novo não muda nada. Se a run A fez 2.000 pontos com o motor 1 e o jogo já está no motor 2, o recorde do motor 2 começa vazio.

**Quando rever:** se uma run guardada puder ser corrigida depois, ou se houver sincronização automática.
