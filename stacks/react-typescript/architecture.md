# Arquitetura React + TypeScript

- Inspecione as versões, convenções e restrições reais antes de propor mudanças. Preserve as convenções saudáveis do projeto; não imponha estrutura nova para adequá-lo ao pacote.
- Prefira limites por feature, componentes coesos e composição. Extraia elementos compartilhados quando houver reutilização demonstrada ou contrato estável.
- Separe apresentação, estado, regras e acesso a dados. Componentes puramente visuais não concentram regra de negócio nem transporte HTTP.
- Modele contratos tipados substituíveis; diferencie dados de domínio, transporte e formulário quando a diferença resolver um problema concreto.
- Defina estados relevantes de carregamento, vazio, erro, sucesso, cancelamento, permissão e concorrência. Considere resultados obsoletos e mudança de rota durante requisições.
- Preserve TypeScript estrito. `any`, supressões e casts inseguros exigem justificativa localizada e uma fronteira verificável.
- Planeje HTML semântico, nomes acessíveis, teclado, foco, responsividade, mensagens de erro e conteúdo localizado desde o desenho.
- Use o desenho como evidência visual. Fonte visual não determina sozinha regras de negócio, estados ou permissões.
- Justifique dependências, camadas e abstrações pelo problema resolvido e custo introduzido. Não escolha um framework arquitetural apenas por preferência.

Se houver integração, declare versão e comportamento esperado do contrato, inclusive falhas. Para identidade, dados sensíveis, efeitos financeiros ou operação crítica, indique ao orquestrador a especialidade necessária e os testes de abuso/falha. O cliente não é a autoridade final de autorização ou de resultado financeiro.

Use o [papel de arquiteto](../../core/roles/architect.md) para plano e encaminhamento; a dependência externa não concede acesso ou escrita em outro repositório.
