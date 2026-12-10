# Implementação React + TypeScript

Aplique esta referência com o [papel de implementador](../../core/roles/implementer.md), no escopo recebido.

- Use componentes semânticos e controles nativos quando adequados. Garanta nome acessível, foco visível e operação por teclado.
- Trate efeitos, assincronismo, cancelamento e estados obsoletos. Não suprima regras de hooks para esconder uma dependência incorreta.
- Valide entrada na fronteira correta. Não exponha segredos no bundle, armazenamento, URLs, logs, screenshots ou evidências.
- Mantenha dados simulados e integrações atrás de contratos substituíveis. Um mock não comprova a integração real.
- Evite casts inseguros e supressões globais. Corrija o contrato ou valide os dados quando o tipo estático não puder garantir a entrada.
- Escreva testes de comportamento proporcionais à mudança e ao risco. Cubra regressões identificadas, sem testar apenas detalhes internos da implementação.
- Adicione dependências somente dentro do plano e da autorização aplicáveis; preserve o gerenciador e lockfile existentes.

Planeje e execute as verificações conforme [validation.md](validation.md). Entregue o resultado ao orquestrador pelo [contrato comum](../../core/handoff.md), incluindo diferenças entre comportamento simulado e integração comprovada.
