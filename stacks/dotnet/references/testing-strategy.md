# Estratégia de testes e uso de TDD

Objetivo: escolher evidências capazes de revelar o defeito relevante, com custo proporcional à mudança. As decisões abaixo são uma síntese operacional deste pacote; as fontes ao final fundamentam conceitos e limitações, não uma obrigação universal de arquitetura ou de método.

## Duas decisões diferentes

- **O que comprovar e onde:** comportamento esperado, riscos, testes de unidade, integração, contrato ou outros necessários e fidelidade do ambiente.
- **Como desenvolver:** teste primeiro (TDD), caracterização antes de refatorar, exploração limitada ou implementação seguida da verificação planejada.

TDD pode usar testes de integração; integração primeiro não significa ausência de TDD. Cobertura mede execução de código, não substitui nenhum desses dois eixos. Nenhuma técnica substitui revisão independente, evidência de execução ou gate humano.

No plano, registre de forma curta: comportamento e risco; resultado esperado; nível e ambiente do teste; técnica escolhida e motivo; limitações e verificações obrigatórias. Reaproveite a infraestrutura existente antes de propor dependências ou abstrações. O implementador não pode reduzir unilateralmente os testes aprovados.

## Escolha da técnica

| Situação observada | Ponto de partida útil | Cuidado que muda a decisão |
| --- | --- | --- |
| Regra clara, cálculo, invariantes ou combinação de condições | TDD com exemplos de negócio e casos de fronteira; unidade quando a regra independe de infraestrutura | Confirme os resultados esperados; testes não resolvem requisito contraditório. |
| Defeito reproduzível | Teste de regressão que falhe pelo defeito antes da correção, quando viável | Escolha a fronteira onde o erro aparece; um mock que elimina o defeito não o reproduz. |
| Legado pouco compreendido que será refatorado | Caracterizar comportamento público relevante antes de alterar a estrutura | Separe comportamento observado de comportamento aprovado; não preserve como requisito um bug, vazamento ou acesso indevido. |
| SDK, integração ou regra ainda incerta | Spike com pergunta, limite de esforço e critério de encerramento; depois consolidar implementação e testes | Não tratar o experimento como código pronto nem usar incerteza para dispensar validação. |
| Risco principal em SQL, transação, contrato HTTP ou middleware | Começar pelo teste de integração da fronteira relevante, inclusive antes da implementação se útil | Simular essa fronteira não comprova seu funcionamento real. |
| Mudança simples com comportamento já coberto | Executar a regressão pertinente e acrescentar apenas o cenário que falta | Não criar interface por classe, testes por método ou camadas só para cumprir um ritual. |

As técnicas podem coexistir em uma tarefa: explorar um SDK, testar primeiro uma regra e verificar a integração real. Justifique a combinação pela incerteza e pelo risco, não pela preferência do agente.

## Quando escolher TDD

1. Liste cenários observáveis e resultados esperados a partir do requisito; priorize o risco ou a próxima dúvida de design.
2. Concretize um teste por vez e observe a falha esperada, sem confundir erro de ambiente com reprodução do problema.
3. Faça o teste e a regressão pertinente passarem sem enfraquecer as asserções; refatore quando houver benefício concreto.
4. Repita e ajuste a lista ao descobrir novos casos. Não copie o resultado calculado para fabricar a expectativa.

Se TDD foi escolhido, registre honestamente o ciclo observado. Uma suíte verde ao final não prova que houve teste primeiro; não invente histórico red/green. TDD não exige escrever todos os testes antecipadamente, nem determina DDD, repositórios ou uma organização de pastas.

## O que um teste deve observar

- Prefira resultados, estado persistido, resposta pública e efeitos de negócio. Uma refatoração interna que preserve o contrato não deveria exigir reescrever toda a suíte.
- Use doubles para controlar relógio, aleatoriedade, falhas e dependências externas quando isso trouxer valor. Declare o que foi substituído e o que deixa de ser comprovado.
- Verificar uma interação é válido quando ela é parte do contrato: não enviar uma notificação sem autorização, por exemplo. Evite fixar a ordem de chamadas internas sem necessidade observável.
- Não acrescente uma abstração apenas para permitir mocks. Se uma fronteira de negócio justificar a abstração, considere também seu custo e os testes da implementação concreta.
- Resultados esperados devem ter origem independente do código sob teste: exemplos aprovados, regras ou contrato. Assertivas triviais e testes que repetem o algoritmo não fornecem confiança proporcional ao número de linhas cobertas.

## Fidelidade da evidência

| Fronteira ou risco | Evidência adequada | Limite a declarar |
| --- | --- | --- |
| Regra determinística | Casos de sucesso, rejeição e limites; propriedades/invariantes quando úteis | Testar a regra isolada não comprova sua ligação ao endpoint nem sua persistência. |
| ASP.NET Core | Integração com host de teste para rota, serialização, políticas e middleware relevantes | `WebApplicationFactory` com autenticação substituída não comprova validação real de token; host em memória não comprova proxy, TLS ou implantação. |
| SQL/EF Core/Dapper | Instância de teste do motor/provedor utilizado, com schema e configurações relevantes; dados sintéticos e isolamento | SQLite substituindo outro motor, EF InMemory e coleções de `DbSet` não comprovam dialeto, tradução, constraints, collation ou transações do destino. |
| Contrato entre aplicações | Consumidor e provedor verificados quanto aos campos, erros e compatibilidade que o consumidor utiliza | Um stub pode divergir do serviço; teste contra contrato fixado não prova a compatibilidade de uma versão ainda não verificada. |

Não exija banco para cada regra pura. Exija fidelidade do provedor quando a afirmação depender dele. Registre versão, schema, collation e outras diferenças que afetem o cenário; use ambiente isolado, nunca produção por conveniência. Testes com doubles podem complementar a evidência real, especialmente na injeção de falhas.

## Casos que dependem do risco

- **Concorrência:** duas operações independentes disputando o mesmo recurso; verifique estado final e resposta do conflito, sem depender de atrasos arbitrários. Diferencie atualização com token otimista de corrida de inserção protegida por constraint única.
- **Idempotência e retry:** repetição da mesma intenção, requisições concorrentes, falha antes/depois de persistir e confirmação de commit incerta. Verifique ausência de efeito de negócio duplicado; contar chamadas em um mock não prova isso.
- **Transação:** falha intermediária, rollback e unidade que será repetida; inclua efeitos externos quando o caso os envolver. Não presuma que transação de banco cobre mensagem, arquivo ou API remota.
- **Autorização e isolamento:** acesso negado, recurso de outro usuário/tenant quando aplicável e ausência de exposição em erro/log. Teste as combinações que sustentam a política, além do caminho autorizado.
- **Mudança de schema:** compatibilidade e preservação dos dados sintéticos representativos, nas condições de implantação previstas no plano. Não imponha downgrade como estratégia universal.

Defina sincronização, limpeza e isolamento dos testes de estado. Não use retries da própria suíte para esconder flakiness. Cenários acima são selecionados pelo risco concreto, não adicionados indistintamente a todo CRUD.

## Encerramento e lacunas

Avalie se os testes falhariam diante do defeito que pretendem prevenir e quais riscos ainda não cobrem. Não estabeleça percentual universal de cobertura nem confunda cobertura alta com qualidade; cumpra o limiar existente do projeto sem tratá-lo como prova suficiente.

Sem ferramenta, serviço, credencial ou ambiente necessário, registre `not-run`, impacto e próxima verificação. Não substitua silenciosamente integração obrigatória por mock, nem declare o teste real aprovado porque a simulação passou. Siga [validation.md](validation.md) para execução, snapshot e origem das evidências.

## Fontes primárias consultadas em 2026-10-27

- [Kent Beck — Canon TDD](https://newsletter.kentbeck.com/p/canon-tdd): análise de cenários, um teste por vez e evolução incremental.
- [Microsoft — Escolha da estratégia de testes EF Core](https://learn.microsoft.com/en-us/ef/core/testing/choosing-a-testing-strategy): diferenças entre provedores e limites dos doubles.
- [Microsoft — Integração ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/test/integration-tests): host de teste e pipeline HTTP.
- [Microsoft — Concorrência EF Core](https://learn.microsoft.com/en-us/ef/core/saving/concurrency) e [resiliência de conexão](https://learn.microsoft.com/en-us/ef/core/miscellaneous/connection-resiliency): conflitos, repetição e commit incerto.
- [Martin Fowler — Mocks Aren't Stubs](https://martinfowler.com/articles/mocksArentStubs.html): verificação de estado, interações e acoplamento dos testes.
- [Martin Fowler — Test Coverage](https://martinfowler.com/bliki/TestCoverage.html) e [Contract Test](https://martinfowler.com/bliki/ContractTest.html): limites da cobertura e divergência de doubles em integrações.

Os documentos EF Core podem evoluir além da versão do projeto. Verifique API, versão e suporte do provedor antes de aplicar detalhes técnicos; fontes não autorizam atualizar dependências.
