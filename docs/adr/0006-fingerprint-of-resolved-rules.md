# A impressão digital conta só as regras já resolvidas

**Problema:** um recorde só vale contra outro com as mesmas regras. Alguém pode mudar um número no cenário e esquecer de aumentar `version`. Com `extends`, a mudança pode estar em outro arquivo.

**Opções:**

1. Confiar em `version`. É o mais simples, mas ninguém percebe o esquecimento.
2. Tirar a impressão do arquivo. Corrigir uma vírgula na descrição ou trocar a ordem dos campos daria um aviso falso, e uma mudança no cenário herdado passaria sem aviso.
3. Resolver a herança, separar só as regras, escrever com as chaves em ordem e tirar a impressão disso.

**Escolha:** a opção 3. Nome, descrição, autor, dificuldade, `id` e `version` ficam de fora. Na herança, os objetos se juntam chave por chave, e as listas são trocadas inteiras. A conta é o FNV-1a de 64 bits, só com inteiros, igual em qualquer aparelho. Ela acha um esquecimento, mas não impede fraude.

**Exemplo:** `climb-add-sub@1` tem a impressão `eb40a292f62ddf5c`. Traduzir o nome para o francês não muda nada. Trocar `"hits": 5` por `"hits": 6` muda a impressão, e o jogo avisa enquanto `version` continuar em 1. Um cenário que herda dele e só muda `"speed": { "max": 2 }` continua com `min` 1 e `fullAt` 0,5.

**Quando rever:** se o ranking for online. Aí uma pessoa pode querer falsificar a impressão, e 64 bits de FNV-1a não bastam.
