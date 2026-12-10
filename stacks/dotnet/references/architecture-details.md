# Fronteiras e execução .NET

Referência para arquitetura, implementação e revisão. Consulte somente as seções relacionadas à mudança ou à dúvida; o papel recebido continua delimitando suas ações.

## Responsabilidades, não uma contagem de camadas

Quando o projeto já adotar camadas semelhantes às abaixo, preserve o grafo aprovado e distribua apenas o comportamento necessário. Os nomes são exemplos, não uma estrutura obrigatória:

- `Presentation`: adaptação HTTP, binding, autenticação/autorização e composição de dependências. Não concentra regras de negócio.
- `Application`: casos de uso e coordenação de dependências/efeitos. Portas e handlers somente com responsabilidade concreta; respeite o limite de dados vigente no projeto.
- `Domain`: comportamento e invariantes do domínio que a aplicação possui. Uma consulta não precisa criar agregado ou serviço de domínio vazio.
- `Infrastructure`: mecanismos de persistência e integrações, incluindo execução das garantias de concorrência/transação escolhidas.
- `SharedKernel`: conceitos compartilhados estáveis com donos e dependências conhecidos. Não presume ausência de framework apenas pelo nome.

Clean Code e Clean Architecture são assuntos diferentes. Clareza, nomes de domínio, coesão, efeitos explícitos e legibilidade são objetivos gerais; uma organização específica em projetos é uma escolha arquitetural. `Presentation -> Infrastructure` para composição e `Domain -> SharedKernel` não aprovam nem reprovam Clean Architecture sozinhos. Inspecione a direção efetiva das dependências do negócio e o conteúdo referenciado. Não mova código nem crie interfaces para obter um rótulo.

## Validação e garantias por responsabilidade

Escolha mecanismos consistentes, sem impor uma única camada de validação:

- **Entrada/contrato:** formato, campos obrigatórios e limites do transporte.
- **Caso de uso/autorização:** ação permitida para identidade/recurso e pré-condições da operação; domínio não depende diretamente de HTTP ou claims.
- **Domínio:** invariantes que devem sobreviver a diferentes entradas (API, job, importação).
- **Persistência:** unicidade, referências, controle concorrente e atomicidade no mecanismo que decide a gravação.

Uma checagem prévia na API não garante unicidade sob corrida. Evite duplicar regras com definições divergentes, mas mantenha proteções nas fronteiras que precisam delas. Centralize o significado da regra quando possível, sem pressupor que FluentValidation substitui constraints ou invariantes.

## Decisões .NET quando a mudança as exige

- **HTTP e dados:** códigos/erros compatíveis, validação, paginação/limites, serialização, versão do contrato e autorização por recurso. Não altere envelope compartilhado por preferência pessoal.
- **Consistência:** limite transacional real, isolamento/concorrência, repetição e efeitos externos; detalhe quem confirma e como reconciliar resultado incerto. Consulte o guia de decisões para legado e persistência.
- **Execução:** I/O assíncrono, propagação de cancelamento onde segura, lifetime de serviços e descarte. Não use `Task.Run` como remédio para I/O síncrono nem compartilhe `DbContext` entre operações concorrentes. Cancelar uma espera não prova rollback de um efeito remoto.
- **Integrações:** timeout, idempotência, política de falhas e contratos. Retry só após classificar a operação e a falha; não presuma segurança de uma escrita por ela usar HTTP.
- **Desempenho/operação:** identifique caminho crítico e medida a obter; projeção, paginação e consulta adequada precedem uma nova infraestrutura de cache quando resolverem o problema. Quando houver cache, defina invalidação, escopo, consistência e observabilidade.
- **Dependências:** compatibilidade com o TFM/runtime/provider reais, licença, manutenção e política do projeto. Não introduza biblioteca, pacote interno ou framework para uma necessidade apenas hipotética.

Quando faltar conhecimento especializado, devolva ao orquestrador a pergunta e seu impacto. Uma consulta a este guia não autoriza executar comandos ou instalar dependências fora da fase recebida.

## Evidência atual e pesquisa

Use primeiro requisitos e código do projeto. Para APIs de framework, suporte, provider, dependências ou afirmações técnicas incertas, confira documentação primária da versão aplicável. Registre URL, versão/data e o que ela sustenta; se a consulta falhar, declare a limitação. Um exemplo de microserviço não exige que a aplicação seja dividida em serviços.

Confira suporte do SDK/runtime e bibliotecas no horizonte de entrega; a instalação deste kit não autoriza adoção sem suporte. Migração ou exceção corporativa exige escopo e decisão próprios. Não transforme uma atualização de patch, um exemplo de documentação ou um diagnóstico de arquitetura em autorização automática de migração.

## Referências primárias

Síntese operacional do pacote, revisada em 2026-10-27; as fontes sustentam os conceitos, não prescrevem todas as decisões deste roteiro.

- [Microsoft — Common web application architectures](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures): responsabilidades e composition root.
- [Microsoft — ASP.NET Core best practices (.NET)](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/best-practices): I/O e caminhos de execução.
- [Microsoft — DbContext lifetime](https://learn.microsoft.com/en-us/ef/core/dbcontext-configuration/): unidade de trabalho, lifetime e ausência de segurança para uso concorrente.
