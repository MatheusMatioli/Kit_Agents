# Estado, evidências e decisões

O estado atual fica em `paths.workItems/<workItemId>/run.json`; o dossiê explica requisitos, plano, resultado e decisões. Artefatos históricos permanecem históricos. O utilitário `check-run` verifica consistência local, não autentica aprovadores nem transforma o JSON em autoridade.

## Estado da execução

`start` cria `schemaVersion: 1.0`, `kind: agent-run`, IDs de item/execução, data, objetivo, tipo, versão do kit e hash do perfil. O orquestrador atualiza os campos sem apagar eventos e documentos anteriores:

- `status`: `intake`, `refined`, `planned`, `implementing`, `reviewing`, `ready_for_acceptance`, `accepted`, `completed` ou `blocked`. `completed` encerra consulta/investigação/revisão; `accepted` encerra a rota de mudança conforme sua política. Uma revisão concluída pode conter parecer FAIL e não aprova o produto.
- `riskTier`: `unclassified` na entrada; depois R0/R1/R2.
- `snapshots`: caminhos dos snapshots de `requirements`, `plan` e `result`.
- `validationPlan`: caminho do JSON de verificações aprovadas, incluído no snapshot do plano.
- `decisions`, `validations`, `findings`, `review`, `correctionRounds` e `nextAction`.

Um status descreve uma situação verificada, não uma intenção. Antes de avançar, conferir o perfil vigente, gates aplicáveis, evidências e limitações. Alteração de perfil invalida a conferência anterior: revisar a política, preservar o registro anterior e abrir uma execução reconciliada; não trocar o hash para ocultar a mudança.

## Snapshots

`snapshot --path <arquivo-ou-pasta>` inclui arquivos existentes e seus hashes. Repita `--path` para cada escopo; não passe uma lista separada por vírgulas como um único caminho. Ausência esperada usa `--absent <caminho>` explicitamente. O arquivo de saída deve ficar fora dos escopos e não é sobrescrito.

Selecione apenas fontes, testes, configuração sanitizada e evidências necessárias. Não capture raiz inteira, caches, credenciais ou `.git`. Congelar escritores durante captura/revisão. O snapshot prova somente o conteúdo enumerado: comparar sua cobertura com plano e diff, incluindo arquivos novos e remoções. Hash não demonstra teste executado, origem ou completude.

`check-snapshot` detecta alteração nos conteúdos/escopos avaliados. Mudança em requisito invalida a decisão funcional correspondente; mudança no plano invalida sua decisão técnica; mudança no resultado invalida a revisão/aceite desse resultado. Não invalidar indiscriminadamente decisões sem impacto.

## Registros

Uma decisão contém `gate` (`functional`, `technical`, `final`), `decision` (`approved`, `rejected`), `snapshotId`, `approver`, `sourceRef`, `decidedAt` e `conditions`. Referencie a fonte humana real e suas condições. Não invente identidade, data, mensagem ou decisão. Arquivos locais podem registrar transcrição, mas autenticação e autoridade precisam ser conferidas na fonte corporativa. Duas strings de aprovador não comprovam duas pessoas.

Uma validação contém `id`, `result` (`passed`, `failed`, `not-run`), `execution` (`executed`, `observed`, `reported`, `not-run`), `evidenceRef`, `command`, `args` e `exitCode`. `executed` significa execução observada nesta etapa; `observed`, evidência de execução inspecionada; `reported`, relato ainda não comprovado. Somente execução/evidência verificável sustenta sucesso; ferramenta indisponível permanece `not-run`. O plano aprova as verificações obrigatórias; não reduzir a lista para conseguir passar.

`validate` produz logs e `result.json` para todas as verificações do perfil aplicáveis ao tipo, incluindo `cwd`, horários e motivos de interrupção. Confira comando, diretório, hash do perfil e pertinência ao resultado atual antes de usar esse registro. O orquestrador incorpora somente evidência conferida ao estado e ao snapshot; o comando não altera `run.json`, não cria revisão nem aprova gates. `--preview` gera apenas plano, sem resultado `passed`; não é evidência de execução. Verificações adicionais do plano continuam necessárias.

Para mudanças, materialize `validation-plan.json` com `{"schemaVersion":"1.0","requiredValidationIds":["lint","scenario-filter"]}` (IDs de exemplo). Inclua esse arquivo no snapshot do plano e indique seu caminho em `run.validationPlan` antes de avançar para `planned`. O validador usa a união da lista aprovada com as verificações do perfil, impedindo retirar uma checagem obrigatória do perfil. Verificações adicionais acordadas no plano devem entrar nessa lista; prosa Markdown não é interpretada automaticamente. Alterar o JSON após a decisão invalida o snapshot do plano.

A revisão contém `mode` (`self_review`, `independent_agent`, `independent_human`), `reviewer`, `sourceRef`, `snapshotId` e `result` (`PASS`, `PASS_WITH_NOTES`, `FAIL`). Outra execução ajuda na revisão, mas não comprova separação de credenciais ou aprovação humana. O revisor não altera o código que revisa; testes que escrevem caches usam ambiente descartável autorizado.

Achados contêm `id`, `severity` (P0–P3), `blocking`, `status` (`open`, `resolved`, `accepted`) e `summary`. `PASS_WITH_NOTES` só admite pendências não bloqueantes. Verificação obrigatória ausente/falha, P0/P1 aberto ou bloqueio não resolvido impedem conclusão.

Use P0 para dano crítico confirmado/urgente, P1 para quebra grave de comportamento ou controle essencial, P2 para falha localizada ou lacuna de verificação sem dano grave demonstrado, P3 para melhoria de menor impacto. Severidade e bloqueio são campos distintos: teste obrigatório indisponível pode ser P2 e ainda impedir aceite. Calibre pelo impacto observado; não invente gravidade para justificar um bloqueio já exigido pelo plano.

## Devolutivas e persistência

O conteúdo devolvido pelos papéis segue [handoff](handoff.md). O orquestrador converte essas devolutivas nos registros acima sem criar decisões ou execuções que não ocorreram. Registre evidências pequenas e sanitizadas; logs grandes podem ficar em armazenamento aprovado com referência acessível. Aprovação local não substitui identidade, proteção de branch e checks de entrega.
