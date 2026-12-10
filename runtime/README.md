# Kit portátil de desenvolvimento

Versão **1.4.0**; formatos de perfil e registros permanecem em **1.0**. Copie esta pasta para um repositório da mesma stack. O processo, os papéis e os critérios técnicos são reutilizáveis; a configuração específica fica em `agent-project.json` e nas fontes locais do projeto, fora deste pacote.

Nenhum modelo é selecionado pelo kit. O núcleo não depende de fornecedor, editor, serviço de coordenação ou pasta acima do repositório de código. A ferramenta adotada precisa conseguir ler arquivos, executar as ações permitidas e persistir evidências; delegação real exige uma integração compatível. Uma conversa sem ferramentas pode discutir o roteiro, mas não comprova implementação ou testes.

## Uso no projeto já preparado

Abra **a raiz do repositório de código**. A entrada `AGENTS.md` encaminha a sessão principal ao orquestrador; descreva a demanda normalmente:

> Adicione um filtro por status à listagem. Siga o processo do projeto, escolha os especialistas necessários e apresente alterações, verificações e revisão.

Se o ambiente não carregar as instruções automaticamente:

> Leia AGENTS.md, agent-project.json e .agents/skills/develop/SKILL.md. Conduza a seguinte demanda: …

Consulta, investigação, revisão e mudança têm percursos distintos. O analista e o arquiteto participam quando há trabalho para eles. Um trabalhador que recebe uma fase executa somente essa fase. A política do projeto define gates e limites; a instalação do kit não aprova funcionalidades.

Especialidades opcionais são selecionadas na composição do pacote e descritas em [extensions.md](extensions.md). O catálogo [roles.json](roles.json) contém os trabalhadores efetivamente instalados. Consulte a extensão pertinente somente quando a demanda precisar dela; o pacote base não pressupõe agentes extras.

A entrada distingue sessão principal de fase delegada antes de expandir o contexto. O principal aplica [workflow](core/workflow.md); o trabalhador aplica [worker](core/worker.md) e seu papel. Ambos preservam a [política](core/policy.md). O [handoff](core/handoff.md) define a devolutiva curta e verificável. Formatos de estado/gates em [evidence](core/evidence.md) entram ao persistir ou auditar registros. Consulte o mapa local indicado pelo perfil e leia somente as fontes pertinentes, além dos invariantes obrigatórios; uma lista de fontes não é ordem de leitura integral.

## Primeiro uso

Copie esta pasta `.agents/` para a raiz do projeto da stack escolhida. Se o projeto já tiver o kit instalado, use o processo de atualização do distribuidor. Na raiz da aplicação, execute em um terminal com Node.js 24:

```sh
node .agents/prepare.mjs
```

Confira a configuração proposta e confirme para aplicar. Para inspecionar somente a prévia, acrescente `--check`. O seletor `--adapter codex|claude|all` controla as definições geradas. Corrija os itens indicados pelo diagnóstico e repita a preparação. Em uma sessão nova do executor, experimente uma consulta em leitura sobre os testes do projeto.

Os comandos individuais de inicialização, diagnóstico e geração permanecem disponíveis para manutenção. Use `node .agents/tooling/kit.mjs help` para consultar as opções e veja o [guia dos adaptadores](adapters/README.md).

## Onde personalizar

| Local | Conteúdo e responsável |
| --- | --- |
| `.agents/core/` | Processo e papéis comuns. Atualização versionada do kit. |
| `.agents/stacks/<stack>/` | Critérios técnicos reutilizáveis, sem nomes de produto. |
| `.agents/skills/develop/` | Procedimento de entrada comum. |
| `.agents/extensions.md` e `.agents/roles.json` | Índice de extensões e catálogo gerados na composição do pacote. |
| `.agents/adapters/` | Tradução opcional para formatos do executor. |
| `agent-project.json` | Comandos, fontes, limites e política do projeto. |
| `docs/agent-context/` | Regras de negócio, decisões e padrões corporativos aplicáveis. |
| `paths.workItems` | Estado e evidências das demandas. O padrão é `docs/agent-work/`. |

O perfil contém `projectId`, `stack`, `contextFiles`, `sourceOfTruth`, `paths`, `validation` e `policy`. Cada verificação declara `id`, `command`, `args`, `cwd` e tipos em `requiredFor`. Os comandos são dados do projeto: o doctor os inspeciona, não os executa. O executor deve examinar efeitos/autorização antes de executá-los.

No `doctor`, `ok` indica consistência da inspeção; `ready` também considera lacunas da descoberta, listadas em `readinessIssues`. Nenhum desses campos comprova build, SDK compatível, permissões ou delegação. Um código de saída zero não substitui a leitura das pendências.

Para conferir o plano e depois executar todas as verificações obrigatórias do perfil para um tipo de tarefa:

```sh
node .agents/tooling/kit.mjs validate --type change --preview
node .agents/tooling/kit.mjs validate --type change --output docs/agent-work/DEMO-001/validation-01
```

`--preview` não executa nada. A execução usa diretório novo, registra logs e códigos reais e interrompe a sequência na primeira falha/indisponibilidade. Verificações adicionais do plano continuam obrigatórias. Veja limites e integração das evidências em [validation.md](docs/validation.md#execução-das-verificações-do-perfil).

`functionalGate`, `technicalGate` e `finalGate` selecionam decisões da rota de mudança; `requiredHumanApprovals` define quantidade de aprovadores finais, não a multiplicação dessa quantidade em cada fase. `independentReview` preserva revisão separada. `gitActions`, `externalWrites`, `realDataAllowed` e `maxCorrectionRounds` delimitam autonomia. O perfil não pode sobrepor restrições do ambiente nem representar uma decisão humana que não ocorreu.

## Fluxo

```mermaid
flowchart TD
  A[Pedido] --> B[Orquestrador e perfil local]
  B --> C{Tipo de tarefa}
  C -->|Consulta ou investigação| D[Exploração e resposta]
  C -->|Revisão| E[Parecer com evidências]
  C -->|Mudança| F[Critérios e plano proporcionais]
  F --> G[Decisões exigidas pelo perfil]
  G --> H[Implementação e verificações]
  H --> I[Revisão]
  I -->|Correção delimitada| H
  I -->|Resultado satisfatório| J[Aceite aplicável]
```

O fluxo termina no limite autorizado. Integração com PR/CI/release é responsabilidade do projeto/organização e não decorre de um parecer positivo.

## Estado e evidência

```sh
node .agents/tooling/kit.mjs start --id DEMO-001 --objective "Adicionar filtro de status" --type change
node .agents/tooling/kit.mjs snapshot --path src --path docs/agent-work/DEMO-001/validation.txt --output docs/agent-work/DEMO-001/result.snapshot.json
node .agents/tooling/kit.mjs check-snapshot --snapshot docs/agent-work/DEMO-001/result.snapshot.json
node .agents/tooling/kit.mjs check-run --id DEMO-001
```

Os caminhos são exemplos, não evidência pronta. Crie arquivos reais antes de capturá-los. Repita `--path` por escopo; ausência legítima usa `--absent`. Os comandos de estado acima não executam o pipeline nem aprovam o resultado. O orquestrador mantém o estado e os validadores detectam inconsistências locais. Veja [evidências](core/evidence.md).

Cada handoff distingue execução, inspeção de evidência e relato. Gates apontam para objetos concretos e sua fonte humana. Um JSON/hash não autentica pessoas; proteção de branch, identidade, permissões e checks corporativos permanecem externos.

## Atualização e manutenção

O `manifest.json` enumera arquivos distribuídos e seus hashes. `verify` detecta mudanças ou arquivos ausentes; não substitui a confiança na origem do release. Preserve finais de linha LF. Nunca regenere hashes só para esconder uma divergência.

Mantenedores alteram a fonte aprovada, incrementam versão, executam os testes, reconciliam referências e produzem manifestos. Consumidores recebem atualização revisável, preservando perfil/contexto e decisões. O pacote instalado é autossuficiente; não depende do checkout do distribuidor para funcionar. Mudanças no core devem ser distribuídas igualmente às stacks; variantes técnicas ficam apenas em `stacks/`.

Veja o [processo de distribuição e atualização](docs/distribution.md) para organizar releases compartilhados pela empresa.

Na atualização 1.0.0 → 1.1.0, acrescente `core/worker.md` e `core/handoff.md`, reconcilie a entrada local, confira os mapas de contexto e regenere adaptadores gerenciados. Configuração personalizada continua protegida contra sobrescrita. Os gates e a lista obrigatória de verificações não foram relaxados. Registros antigos preservam versão/hash originais; uma retomada usa reconciliação explícita, sem alterar o histórico para fazê-lo parecer atual. As decisões de desenho desta revisão estão em [prompt-design.md](docs/prompt-design.md).

Na atualização 1.1.0 → 1.2.0, foram acrescentados o especialista de legado e o executor `validation-runner.mjs`. Na 1.3.0, a investigação de legado passa à extensão opcional `legacy-analysis`, mantendo seus caminhos instalados. Consumidores que já usam esse especialista devem selecionar a extensão ao atualizar. O pacote inclui `roles.json` e `extensions.md` gerados; os adaptadores registram apenas os papéis desse catálogo. Remover uma extensão requer reconciliar suas referências e adaptadores existentes; o gerador recusa papéis antigos ausentes do catálogo e não os apaga automaticamente. `validate` continua explícito, separado de `doctor` e `verify`. Perfil, gates, modelos e permissões permanecem iguais; registros históricos preservam versão/hash originais.

Testes do kit, independentes do código de produto:

```sh
node --test .agents/tooling/kit.test.mjs .agents/tooling/validate.test.mjs .agents/tooling/portability.test.mjs .agents/adapters/generate.test.mjs
```

Consulte [avaliação e portabilidade](docs/validation.md) para diferenciar teste estrutural, teste comportamental e homologação no executor. Novas instruções não revalidam retrospectivamente evidências históricas.
