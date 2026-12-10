# Referência de validação .NET

Execute a união das verificações obrigatórias do perfil e do plano; o plano pode acrescentar, não dispensar. Use os comandos, argumentos e diretórios de `agent-project.json`, conferindo a solution e o ambiente reais. Exemplos de documentação não substituem esses comandos nem autorizam sua execução.

Consulte [testing-strategy.md](testing-strategy.md) somente para esclarecer técnica, fidelidade ou lacuna do plano. TDD é contextual. Uma lacuna material retorna ao orquestrador; verificação indisponível permanece `not-run`.

## Preparação e verificações adicionais

Ao planejar ou executar a validação .NET:

1. Confirme SDK/TFM, feed e sequência restore → build → test do perfil; preserve configuração, argumentos e runsettings existentes. Modo interativo somente se o feed exigir autenticação autorizada.
2. Acrescente verificadores/analyzers realmente configurados no projeto conforme o impacto.
3. Inclua inicialização, health e OpenAPI quando necessários ao comportamento alterado. Se obrigatórios, falta de ambiente impede concluir a validação.

Não invente comandos de lint, cobertura ou análise que o repositório não possua.

## Evidências por risco

- unidade: regras, mapeamentos, validação e erros de negócio;
- integração HTTP: roteamento, filtros, autenticação, autorização, CORS, serialização e middleware;
- integração de dados: queries parametrizadas, transação, constraints, mapeamento e semântica do provedor em ambiente controlado;
- contrato: expectativas do consumidor, payload, erros, versionamento e compatibilidade com o provedor;
- arquitetura: referências entre projetos e convenções críticas;
- segurança: ausência de segredo, autorização efetiva, entrada não confiável e sanitização de logs;
- resiliência: timeout e políticas sem retry inseguro de escrita;
- operação: health checks mapeados e configuração obrigatória validada.

Um teste que apenas reproduz a implementação sem verificar comportamento não conta como evidência suficiente.

Informe quais dependências foram substituídas. Testes de regras com doubles não comprovam SQL ou transações do provedor real; autenticação substituída no host de teste não comprova validação real de token. Integrações obrigatórias sem ambiente continuam `not-run`, mesmo que a simulação passe. Cobertura alta e suíte verde não provam que TDD foi praticado nem eliminam lacunas de risco.

## Resultado da fase

Use o [contrato de devolutiva](../../../core/handoff.md) para comandos, resultados e evidências. O formato detalhado de estado/snapshots entra somente ao preparar ou conferir esses registros. A evidência precisa corresponder ao resultado avaliado; alterações posteriores exigem repetir as verificações afetadas.

Dados, credenciais e efeitos externos seguem a política comum e local. Não use produção por conveniência. Integração entre repositórios exige evidência do contrato consumidor/provedor pertinente à mudança.

Build e testes podem escrever caches e artefatos. Revisor em leitura solicita ao orquestrador uma execução independente em ambiente descartável autorizado quando necessária; não amplia permissões nem modifica a fonte avaliada.
