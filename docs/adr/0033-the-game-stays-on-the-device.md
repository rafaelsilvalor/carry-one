# 0033: O jogo fica no aparelho, e a versão nova vale na abertura seguinte

**Problema:** o jogo precisava de internet para abrir. Guardar o jogo no aparelho resolve, mas uma cópia mal cuidada prende a pessoa em uma versão velha, ou troca o jogo no meio de uma run.

**Opções:**

- **`vite-plugin-pwa`:** pronto e conhecido, mas traz mais de 300 pacotes para regras que cabem em uma página, e a troca de versão fica por conta dele.
- **Um arquivo próprio** (escolhido): `offline/worker.js`, sem dependência, com a troca de versão testada em `e2e/offline.spec.ts`.

**Como funciona:**

- Depois da primeira tela, o navegador guarda cerca de 0,7 MB: página, código, letras, temas, idiomas e ícones. Os sons são calculados na hora.
- As músicas somam 8,6 MB. Cada uma só fica guardada depois de tocar uma vez. Sem internet, uma tela cuja música nunca tocou fica em silêncio.
- O jogo abre sempre da cópia, sem esperar a rede. Enquanto isso, o navegador procura uma versão nova e a baixa por trás.
- A versão nova pede para assumir mais de uma vez. O navegador às vezes esquece o primeiro pedido, quando a versão antiga está respondendo à página naquele instante, e a nova ficaria parada até todas as abas fecharem.
- Cada arquivo tem uma impressão digital. Se um faltar ou for de outra versão, nada é trocado, e a próxima abertura tenta de novo.
- A página aberta segue com o código que já carregou. Por isso a troca nunca entra em uma run.
- Sem espaço para a versão nova, saem primeiro as músicas. Se ainda não couber, a cópia velha também sai, e o jogo volta a abrir pela internet em vez de ficar parado nela.
- As runs ficam no IndexedDB, e nada aqui mexe nelas.

**Exemplo:** a versão nova sai às 10h. Quem abre às 11h ainda joga a antiga, e a nova chega por trás. Na abertura seguinte, já é a nova.

**Limite:** o GitHub Pages pode levar alguns minutos para trocar todos os arquivos. Quem abre bem nessa hora recebe a versão nova uma abertura depois.

**Se uma versão ruim for publicada:** desfaça o commit e publique de novo. O navegador procura a versão nova em toda abertura, mesmo que a página não mostre nada, e a corrigida vale na segunda. Um teste passa por esse caso.

**Se for preciso desistir disso:** não basta apagar o `sw.js`. Publique no lugar dele um que se remove:

```js
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith(`carry-one ${self.registration.scope} `)) await caches.delete(name);
      await self.registration.unregister();
    })(),
  ),
);
```

**Quando rever:** se o jogo passar a ter endereços próprios para cada tela, ou se o pacote crescer muito.
