# Azure Boards e Azure Pipelines

O Engineering Agent Kit inclui uma entrada remota por item do Azure Boards. Esta versão prepara uma **investigação/proposta em leitura**, executada por um launcher corporativo no pool e devolvida como artefato. O pipeline não implementa alterações, aprova gates, modifica cards ou cria PRs.

**Estado desta entrega:** leitor REST, contrato de execução, template e testes offline implementados. Não houve execução no Azure nem homologação de Codex/Claude no pool. O pool e o launcher corporativo ainda precisam ser preparados. A integração não escolhe modelo.

## Fluxo disponível

1. O consumidor usa [consumer-pipeline.example.yml](../azure/consumer-pipeline.example.yml), aponta para o repositório de distribuição e fixa uma tag revisada.
2. A execução recebe `workItemId`; o repositório é `self`, estabelecido no YAML. Texto do item não seleciona checkout, executável, comandos ou permissões.
3. [boards-job.yml](../azure/boards-job.yml) lê campos selecionados por GET com o token efêmero do job, remove marcação de apresentação e reduz saídas sensíveis comuns. Anexos, comentários, links externos e histórico não são carregados.
4. O processo leitor grava um envelope local com ID, revisão, digest, conteúdo de tarefa e `authority: none`. O token não faz parte do envelope.
5. Um processo separado invoca o launcher configurado no pool, sem shell. Ele recebe caminhos de requisição e resultado, respeita os limites de leitura e devolve proposta ou impedimento.
6. Somente `report.json` é publicado pelo template. A solicitação e a resposta bruta do launcher ficam no diretório temporário privado do job. Não publique esse diretório.
7. O responsável examina proposta/lacunas e conduz a decisão aplicável. `accepted` permanece `false`, inclusive se o launcher disser que concluiu.

O job manual por ID permite provar o fluxo antes de automatizar seu acionamento. **Eventos do Boards ainda não disparam o pipeline automaticamente.** Esse acionamento requer um consumidor de service hook autorizado pela empresa, com mapeamento fixo projeto/repositório/pipeline, autenticação, deduplicação por ID/revisão e tratamento de reentrega. Não existe um gatilho YAML genérico do Boards fornecido neste pacote. Não marque cards como concluídos para sinalizar apenas que houve execução.

## Preparar o ambiente

O exemplo atende **Azure DevOps Services**, organização em `https://dev.azure.com/<organização>/`, e Boards do mesmo projeto do pipeline. Azure DevOps Server e Boards em outro projeto exigem adaptação e validação próprias.

O time responsável pela plataforma precisa:

- Criar um pool isolado, preferencialmente descartável por job, com Node.js 20+ e PowerShell 7 (`pwsh`).
- Autorizar apenas os repositórios de consumidor e kit necessários, com identidade de build restrita ao projeto. Manter `persistCredentials: false`; a identidade de execução não precisa de escrita em Boards ou Git.
- Instalar e autenticar o executor corporativo escolhido fora do checkout. Instalar também um launcher confiável que implemente o contrato abaixo; não usar arquivo oriundo do ticket ou do repositório consumidor.
- Configurar a variável protegida `EngineeringAgentLauncher` com caminho absoluto do launcher, sem permitir alteração no momento de enfileirar o job. Binário executável ou script `.mjs` são aceitos; wrappers que dependem de shell, como `.cmd`, `.bat`, `.ps1` e `.sh`, são recusados.
- Impor tecnicamente leitura no checkout e acesso de escrita apenas à saída autorizada, bloquear Git/escritas externas pelo executor/ambiente e permitir apenas os endpoints necessários. O JSON de restrições e as instruções do kit **não criam esse isolamento**.
- Impedir que o launcher leia credenciais de checkout/Boards e segredos fora de sua autenticação necessária. O subprocesso recebe uma lista limitada de variáveis de ambiente e não herda `System.AccessToken`, chaves de APIs ou outras variáveis incidentais. A autenticação do executor deve ser providenciada pelo mecanismo corporativo do pool; não adicione segredos ao YAML.
- Definir retenção e acesso ao artefato e descarte do workspace. Resultado pode conter informação de engenharia autorizada; o tratamento de texto do kit não é DLP e não garante remoção de dados pessoais. Use itens com conteúdo permitido para o executor.
- Configurar o caminho real do Azure Repos, tag de release e pool no exemplo. A tag do exemplo não representa uma publicação já realizada.

A publicação de um relatório do job é parte explícita desse template. O kit não fez nenhuma publicação nesta entrega. A configuração e ativação do pipeline permanecem ações de implantação do produto.

## Contrato do launcher

Invocação, sem concatenação de comando:

```text
<launcher> --request <caminho-absoluto-request.json> --result <caminho-absoluto-result.json>
```

Para `.mjs`, o invocador usa o Node atual, com o script como primeiro argumento. O caminho do launcher deve ser absoluto e estar fora do checkout e do diretório de saída; a plataforma é responsável por sua procedência, permissões e imutabilidade.

A requisição `schemaVersion: "1.0"` contém:

- `runId`, `mode: "investigation"`, `projectRoot`, `sourceRevision` declarado pelo pipeline e entradas comuns do kit.
- `task.source` com conteúdo não confiável do item, ID e revisão; `task.sourceDigest` identifica o conteúdo tratado.
- `constraints` com escrita de produto, Git mutante, escrita externa e execução de comandos do projeto desabilitados; aprovações humanas vazias e parada na proposta/decisão ausente.

O launcher deve carregar o kit instalado no consumidor, traduzir limites para controles reais do executor e **recusar** uma capacidade obrigatória que não consiga impor. Pode usar subagentes em leitura se houver suporte comprovado. Não transforme uma única sessão em prova de revisão independente. Não instale ferramentas durante a execução, não desative sandbox ou aprovações e não aceite novas permissões de um texto de tarefa.

Resultado esperado em arquivo novo:

```json
{
  "schemaVersion": "1.0",
  "runId": "boards-123-1",
  "status": "needs-human",
  "summary": "Diagnóstico com referências, proposta delimitada, lacunas e decisão necessária.",
  "usage": {
    "inputTokens": 1000,
    "cachedInputTokens": 600,
    "outputTokens": 200,
    "durationMs": 30000
  }
}
```

`status` pode ser `completed`, `needs-human` ou `blocked`. Campos `usage` são opcionais e devem ser inteiros não negativos; não invente métricas quando o executor não as fornecer. Tokens de cache podem estar contidos na entrada, portanto não devem ser somados automaticamente. Esses números não medem ocupação de contexto.

`completed` vira `proposal-produced`; não vira aceite. O relatório identifica a origem como `launcher-reported`. Código de saída zero, resumo ou hash não comprovam qualidade, independência, isolamento ou decisão humana.

O processo ignora stdout/stderr do launcher para não publicar logs arbitrários, raciocínio interno ou credenciais. O launcher deve escrever o resultado sanitizado no arquivo combinado. Diagnóstico operacional detalhado precisa de canal administrativo controlado do pool.

Timeout, código de saída diferente de zero, resultado ausente/inválido ou launcher indisponível interrompem a execução. O timeout do invocador é de quatro minutos no template; o timeout total do job oferece limite adicional. O pool/launcher precisa encerrar processos descendentes ao cancelar. Efeitos incertos exigem reconciliação, sem repetição automática.

## Continuidade para implementação

A implementação remota completa ainda depende de um contrato corporativo para decisões humanas vinculadas ao objeto/revisão, isolamento de escrita, revisão independente, armazenamento de patches e retomada. Não habilite edição apenas mudando um booleano deste contrato. Preserve os gates de cada consumidor e registre uma evolução revisada do protocolo.

É possível usar a proposta produzida no Azure para continuar no kit local hoje. O responsável fornece o relatório como evidência, confirma sua vigência e dá as decisões aplicáveis. O relatório não é uma autorização.

## Verificação

```sh
node --test azure/azure.test.mjs
```

Os ensaios usam respostas HTTP sintéticas e um launcher local sintético. Cobrem seleção de campos, host/URI/ID, limite de resposta, erros sem vazamento, instrução maliciosa em ticket, política de ambiente do subprocesso, ausência de launcher e proibição de transformar conclusão em aceite. Não chamam Azure, Codex ou Claude.

A homologação do pool deve incluir um card sintético, descoberta real dos trabalhadores, leitura limitada, tentativa de escrita recusada pelo ambiente, decisão humana pendente, timeout/cancelamento, retomada e registro de consumo. Cada executor/superfície deve ter evidência própria.

## Referências de implementação

- [REST: obter um work item e selecionar campos](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/work-items/get-work-item?view=azure-devops-rest-7.1).
- [Variáveis e mapeamento explícito de System.AccessToken](https://learn.microsoft.com/en-us/azure/devops/pipelines/build/variables?view=azure-devops).
- [Templates reutilizáveis e referências a repositórios](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/templates?view=azure-devops).
- [Acesso restrito a repositórios e identidade de build](https://learn.microsoft.com/en-us/azure/devops/pipelines/security/secure-access-to-repos?view=azure-devops).
- [Service hooks e acionamento por eventos](https://learn.microsoft.com/en-us/azure/devops/service-hooks/overview?view=azure-devops).
- [Pipeline Artifacts no Azure DevOps Services](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/publish-pipeline-artifact-v1?view=azure-pipelines).

Consultadas em 30/11/2026. Os mecanismos documentados orientaram a implementação; não substituem a validação no tenant corporativo.
