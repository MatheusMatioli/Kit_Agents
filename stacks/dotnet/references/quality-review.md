# Referência de revisão de qualidade .NET

Aplique o [papel de revisor](../../../core/roles/reviewer.md) e selecione abaixo os riscos do diff. Consulte ADRs e baseline somente nos pontos que sustentam os critérios ou a decisão avaliada.

Ordem sugerida:

1. critérios de aceite, bugs e regressões;
2. segredo, autenticação, autorização e exposição de dados;
3. contratos HTTP, códigos de status e compatibilidade;
4. transação, concorrência, idempotência e persistência;
5. referências entre camadas e duplicação de padrões;
6. integrações, timeout, resiliência e observabilidade;
7. configuração por ambiente, CORS, health e OpenAPI/runtime;
8. pacotes, registros e código sem uso;
9. testes e validações ausentes ou sem valor comportamental;
10. documentação e decisões não atualizadas.

Se houver dúvida de desenho ou fidelidade, consulte o tópico encaminhado por [architecture.md](architecture.md) ou [testing-strategy.md](testing-strategy.md). Para I/O, DI, dados e integrações, confira [execução e efeitos](architecture-details.md#decisões-net-quando-a-mudança-as-exige). Não recarregue a fase técnica inteira.

Ausência de agregado, repository, MediatR, TDD ou camada não é defeito por si. Investigue abstração sem responsabilidade, regra divergente, transação presumida e teste incapaz de revelar o defeito. Não exija TDD retroativo ou cobertura como substituto de evidência comportamental.

Registre achados e veredito pelo [contrato comum](../../../core/handoff.md), distinguindo regressão introduzida, problema preexistente e hipótese ainda não confirmada. Entregue o parecer ao orquestrador, incluindo necessidade de especialista ou reexecução independente; não abra nova delegação nem corrija a fonte. Verificações obrigatórias são a união de perfil e plano, e pendência bloqueante não cabe em `PASS_WITH_NOTES`.
