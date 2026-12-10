# Stack .NET

Este complemento aplica os papéis comuns a APIs e serviços .NET. Não fixa SDK, arquitetura, biblioteca, banco, identidade ou convenção de empresa. Use o perfil e o mapa local, quando disponível. Trabalhadores seguem [worker.md](../../core/worker.md); o processo completo pertence ao orquestrador.

## Descoberta antes de planejar

Localize `global.json`, solutions (`.sln`/`.slnx`), projetos, target frameworks, pacotes, testes e comandos configurados. Inspecione somente a configuração necessária, sem carregar segredos. Compare requisitos de SDK com o ambiente disponível. A existência de um SDK mais novo não autoriza alterar `global.json`, target frameworks ou dependências.

Confira a política de suporte na documentação oficial quando a decisão envolver adoção ou manutenção de plataforma/dependências. Versão sem suporte exige decisão de migração ou exceção corporativa delimitada; não atualize silenciosamente o produto.

## Contexto por fase

| Papel comum | Complemento .NET |
| --- | --- |
| `orchestrator` | Descobrir raiz, perfil, comandos e dependências externas. Definir responsáveis e contrato de cada fase. |
| `analyst` | Identificar consumidores, entradas, saídas, efeitos, erros e critérios. Distinguir comportamento observado de regra aprovada. |
| `architect` | Ler [arquitetura](references/architecture.md), investigar código afetado e definir verificações proporcionais. |
| `implementer` | Seguir [validação](references/validation.md). Mudança em I/O, DI, persistência ou integração exige a seção de [execução e efeitos](references/architecture-details.md#decisões-net-quando-a-mudança-as-exige). Para dúvidas de técnica/fidelidade, consultar [estratégia de testes](references/testing-strategy.md#fidelidade-da-evidência). |
| `reviewer` | Usar [revisão de qualidade](references/quality-review.md), acrescentando a referência técnica do risco encontrado. |

Detalhes de [desenho](references/design-choices.md), [fronteiras de execução](references/architecture-details.md) e [testes](references/testing-strategy.md) entram por necessidade. Não carregue todas as referências para responder uma pergunta local.

## Limites de aplicação

- Reutilize o desenho saudável existente. Camadas, vertical slices, DDD, CQRS, mediação e TDD são decisões distintas, justificadas pelo problema.
- Segurança, consistência, tratamento de falhas e testes de comportamento continuam necessários em soluções pequenas.
- Comandos da documentação são exemplos. Execute a união das verificações obrigatórias do perfil e do plano; o plano pode acrescentar, não dispensar. Não invente ferramenta de lint, cobertura ou análise.
- Dependência externa indisponível é registrada como não verificada. Mock não comprova integração real.
- Contrato com consumidor externo precisa de versão, comportamento e verificação pertinentes. Bootstrap e padrões corporativos pertencem ao contexto do projeto; este complemento não inicia geração ou acesso a feeds.

Devolva resultado ao orquestrador pelo [contrato comum](../../core/handoff.md). Autoridade, escopo e independência seguem o núcleo; esta referência acrescenta critérios técnicos.

## Reuso

Distribua a pasta `.agents` completa e mantenha o perfil fora dela. No destino, inicialize um perfil próprio, confira o ambiente e escolha o adaptador necessário. Referências corporativas e dossiês de outro produto não acompanham o kit.
