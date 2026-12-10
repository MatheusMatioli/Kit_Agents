# Escolhas de desenho .NET

Leia somente os tópicos envolvidos na decisão. Esta é uma régua de julgamento, não uma lista de componentes a implementar. Opções diferentes podem coexistir em casos de uso distintos; preserve contratos e convenções saudáveis.

## Comece pela natureza do problema

| Situação observada | Ponto de partida | O que pode justificar evolução |
| --- | --- | --- |
| Consulta, projeção ou cadastro com poucas regras | Caso de uso coeso, contrato explícito e acesso a dados adequado | Regras acopladas, repetidas ou difíceis de preservar; medidas que mostrem limitação |
| Regras próprias interdependentes, estados e invariantes | Modelo comportamental delimitado; avaliar DDD tático seletivo | Evidência de que encapsular comportamento evita estados inválidos e torna alterações verificáveis |
| Integração cuja regra pertence a outro sistema | Adaptador/fachada e tradução do contrato; coordenação dos efeitos | Migração de autoridade aprovada ou custo demonstrado da dependência |
| Leitura e escrita com necessidades diferentes | Separar operações e projeções no desenho atual | Modelos distintos úteis; armazenamento separado só com requisitos adicionais e capacidade operacional |
| Risco elevado em operação simples | Manter o desenho simples e reforçar autorização, consistência, revisão e evidências | Risco não é, por si, motivo para DDD, mensageria ou distribuição |

Não confunda simplicidade com ausência de controle. Não transforme uma consulta em domínio rico, nem reduza uma regra complexa a setters públicos por preferência por CRUD.

## DDD: limites e comportamento

**Estratégico:** esclareça linguagem, quem possui cada regra, fronteiras de modelo e tradução entre contextos quando houver ambiguidade ou integração. Um bounded context não equivale automaticamente a um serviço, banco, projeto ou repositório separado.

**Tático:** considere entidades, value objects, agregados e serviços de domínio apenas onde expressam comportamento ou restrições úteis. Um value object pode proteger unidade/identidade/validade sem exigir o restante do catálogo DDD. Defina agregado pela consistência que precisa proteger, não por tabela ou navegação do ORM. Dê nome à invariante, à operação que a altera e ao mecanismo que a mantém sob concorrência.

Uma leitura pode produzir DTO/projeção sem reconstruir agregado. Eventos de domínio têm finalidade explícita; não são obrigatórios para alterar toda entidade. Handler de evento em memória não é entrega durável. Regras pertencentes a procedure ou sistema externo não ganham uma segunda autoridade .NET para justificar DDD; sua migração precisa de decisão própria.

## CQRS, mediação e eventos são decisões separadas

- Separar métodos/handlers de leitura e escrita pode ser apenas organização do código existente.
- CQRS separa os modelos/responsabilidades de leitura e escrita; pode compartilhar o mesmo banco. Avalie se a separação acrescenta utilidade suficiente ao caso.
- MediatR é um mecanismo de comunicação em processo. Manter seu uso coerente no projeto não exige criar dois bancos, fila ou domínio rico. Ele não fornece entrega durável ou atomicidade entre sistemas.
- Bancos/modelos atualizados assincronamente exigem definir atraso aceitável, leitura após escrita, reprocessamento, ordenação quando necessária e operação da sincronização.
- Event Sourcing muda a fonte de verdade para eventos. Exige tratar evolução, reconstrução, correções e operação; trilha de auditoria, isoladamente, não o torna necessário.

Não remova MediatR de uma feature isolada para adotar um segundo padrão sem ganho e migração aprovados. Na direção inversa, não adicione o mecanismo a um projeto que não o usa apenas para receber o rótulo CQRS.

## Clean Code, arquitetura e abstrações

Busque nomes que expressem intenção, coesão, dependências e efeitos visíveis, erros compreensíveis e facilidade de testar comportamento. Trate números mágicos de linhas, uma interface por classe e extração de todo bloco como preferências que exigem contexto, não como provas de qualidade.

Uma abstração precisa de uma responsabilidade atual: limite de sistema, contrato estável, substituição relevante, proteção de regra ou reutilização comprovada. Pequena repetição pode ser preferível a uma generalização incorreta; duplicação da mesma regra de negócio merece atenção distinta de duas estruturas parecidas por acaso. Preserve uma abstração existente útil mesmo que só tenha uma implementação.

Organização por feature e arquitetura em camadas não são escolhas mutuamente exclusivas. Inspecione dependências reais: permitir composição no host não permite regra de negócio dependente de HTTP, SQL ou configuração do host. Não crie projeto, mapper, factory, serviço ou interface sem explicar o problema concreto resolvido.

## Persistência, transação e concorrência

Escolha EF Core, Dapper ou acesso aprovado segundo queries, escrita, provider, schema legado, transações e convenções reais. EF não implica DDD; Dapper não dispensa limites e parametrização. Não combine tecnologias para uma flexibilidade apenas hipotética.

O `DbContext` já representa unidade de trabalho. Por padrão, um `SaveChanges` usa a atomicidade transacional quando o provider a suporta; confirme a configuração efetiva antes de assumir a garantia. Desabilitar transações automáticas sem uma transação explícita pode permitir gravação parcial em múltiplos comandos. Não generalize a garantia a várias chamadas, contextos, procedures com commits próprios ou serviços externos. Uma camada adicional de Unit of Work/repository precisa acrescentar um contrato útil; embrulhar cada método do ORM sem nova responsabilidade não basta. No desenho com agregados, repository atende à raiz e à sua consistência, não obrigatoriamente a cada tabela.

Para uma escrita relevante, defina: dono da transação, conexão/recursos participantes, ponto de confirmação, concorrência, semântica de repetição e recuperação. Uma verificação anterior à gravação não evita corrida; use garantias do armazenamento e/ou controle concorrente adequado. Recursos como `rowversion`, bloqueios e níveis de isolamento dependem do provider real.

**Resultado incerto:** timeout pode ocorrer depois do efeito. Não prometa que rollback local desfaz commit de procedure ou comando remoto. Confirme contrato/idempotência/reconciliação antes de repetir. Outbox só une estado e evento quando participam da mesma transação; não torna uma mutação remota já confirmada atômica. Não prometa execução exatamente uma vez com retry ou mensageria.

## Distribuição, desempenho e evolução

Prefira a topologia já adequada ao produto. Extração de serviço exige motivo concreto, como fronteira e autonomia operacional, implantação independente ou escala comprovada, e condições para operar falhas distribuídas. Modularidade pode ser obtida dentro de um processo; a quantidade de domínios ou projetos não determina quantidade de serviços.

Para lentidão, peça ou proponha medição de consulta/I/O, cardinalidade, alocações e latência relevante. Não invente metas. Cache, filas ou réplicas precisam de ganho esperado e estratégia de consistência/falha; índice, projeção e paginação podem resolver a demanda com menor custo. Se houver tarefa durável, defina persistência, retomada e duplicidade; não confunda trabalho em memória com processamento garantido após reinício.

Uma decisão adiada deve informar o sinal para reavaliação. Uma decisão cara ou difícil de reverter merece alternativa e ADR. A ausência de padrão só precisa de justificativa quando ele foi proposto, é esperado pelo baseline aplicável ou resolve um risco real — não produza uma lista de recusas para toda feature.

## Referências primárias

Consultadas em 2026-10-27. Os critérios acima são síntese operacional do pacote; adapte exemplos publicados à versão, ao domínio e à topologia reais.

- [Microsoft — DDD-oriented microservice](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice): distingue complexidade de domínio de CRUD simples; o exemplo de implantação não é uma obrigação do pacote.
- [Fowler — Bounded Context](https://martinfowler.com/bliki/BoundedContext.html) e [Transaction Script](https://martinfowler.com/eaaCatalog/transactionScript.html): fronteiras de modelo e organização por operação.
- [Microsoft — CQRS](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs): separação, cenários de uso e custos de consistência.
- [MediatR — repositório oficial](https://github.com/LuckyPennySoftware/MediatR): comunicação em processo; confira versão e condições de uso antes de adoção.
- [Microsoft — EF Core transactions](https://learn.microsoft.com/en-us/ef/core/saving/transactions) e [concurrency](https://learn.microsoft.com/en-us/ef/core/saving/concurrency): garantias transacionais e conflitos dependentes do provider.
- [Microsoft — Domain model validations](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-model-layer-validations): invariantes e validações nas responsabilidades apropriadas.
- [Fowler — YAGNI](https://martinfowler.com/bliki/Yagni.html): custo de funcionalidades e generalizações presumidas.
