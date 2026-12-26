# Cenários são dados, nunca código

**Problema:** as regras de pontos e runs precisam mudar com facilidade, e um dia outras pessoas vão criar cenários.

**Opções:**

1. Regras no código. É o mais simples, mas cada ajuste pede uma mudança no programa.
2. Cenário com pequenos trechos de código. Permite qualquer regra, mas abrir o cenário de um estranho passa a ser um risco.
3. Cenário só com dados, validado antes de carregar. É seguro e fácil de copiar, mas um tipo de regra inédito ainda pede código uma vez.

**Escolha:** a opção 3. Segurança e facilidade de ajuste valem mais que liberdade total.

**Exemplo:** para a sequência render mais, basta trocar `"step": 0.2` por `"step": 0.3`. Com 10 acertos seguidos, o multiplicador vai de ×1,4 para ×1,6. Já uma vida que se recupera a cada 20 acertos não existe no formato: alguém programa essa regra uma vez, e depois ela vira um campo.

**Quando rever:** se a maior parte dos cenários novos pedir código.
