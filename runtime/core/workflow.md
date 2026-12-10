# Processo de desenvolvimento

Fluxo da sessão principal. A raiz é o repositório que contém `agent-project.json`; nenhuma pasta coordenadora externa é necessária. Este roteiro é da sessão principal. Uma fase delegada usa [worker](worker.md).

## Entrada e contexto

Assuma [orchestrator](roles/orchestrator.md), confira perfil e [policy](policy.md). Consulte invariantes essenciais e a rota do mapa local indicado pelo perfil; sem mapa, selecione as fontes pertinentes em `contextFiles`/`sourceOfTruth`. Esses campos são índices, não uma ordem de carregar todo o acervo. A memória da sessão não substitui fontes necessárias.

Use o README da stack para localizar a referência pertinente. Leia [evidence](evidence.md) quando persistir ou auditar registros, snapshots e decisões. Uma fonte obrigatória ausente é uma lacuna, não licença para presumir seu conteúdo.

Antes de implementar, confira a integridade do kit e o ambiente. Reutilize evidência acessível de `verify`/`doctor` enquanto kit, perfil e ambiente permanecerem os mesmos. Mudança material ou resultado desconhecido exige nova conferência. Registre capacidades reais de leitura, escrita, execução, delegação, revisão e persistência; disponibilidade não concede autorização.

## Rotas

| Tipo | Percurso |
| --- | --- |
| `question` | Exploração pertinente → resposta fundamentada, sem gates de mudança. |
| `investigation` | Hipóteses → inspeção/reprodução autorizada → diagnóstico. Mudança de produto exige nova autorização/rota. |
| `review` | Critérios e diff → revisão → achados, sem corrigir o objeto avaliado. |
| `change` | Critérios/plano → decisões aplicáveis → implementação/verificações → revisão → aceite. |

Escolha o primeiro especialista pela lacuna: analista para requisitos, implementador para defeito delimitado, arquiteto para decisão material, revisor para avaliação. Papéis não são uma fila obrigatória. Especialidades de segurança, dados, acessibilidade ou operação entram por dúvida/risco concreto.

Consulte [extensions.md](../extensions.md) quando a demanda exigir uma especialidade adicional. Use somente módulos instalados e pertinentes; sua presença não torna a participação obrigatória. A extensão fornece o papel e suas referências, mantendo política, decisões e limites comuns. Capacidade ausente é uma lacuna a encaminhar, sem presumir disponibilidade de um agente.

## Mudanças e gates

1. Localize a execução pertinente, confirme escopo, critérios e risco R0/R1/R2. Crie estado somente se ainda não existir; use o contrato de evidências.
2. Materialize requisitos e plano proporcionais. Identifique caminhos de escrita, contratos, verificações obrigatórias e critérios de revisão. O plano acrescenta verificações às exigidas pelo perfil, sem dispensá-las. Solicite somente decisões ainda ausentes para o objeto e escopo atuais.
3. Aplique `functionalGate` e `technicalGate` antes da implementação. A apresentação pode ser conjunta se a política permitir, mantendo os objetos identificados. Consulta/investigação/revisão sem mudança não exige esses gates.
4. Delegue com escopo fechado, um escritor por conjunto de arquivos e contrato estável antes de paralelizar consumidores/provedores. Outro repositório é uma dependência: encaminhe contrato e tarefa, sem inferir acesso à sua árvore.
5. Confira evidências atuais. O revisor recebe critérios/plano, diff relevante, fontes, snapshots e resultados, além do resumo do implementador. Ele não corrige a fonte avaliada.
6. Após correção, revalide os impactos e atualize as evidências pertinentes. Aumento de escopo/risco ou alteração material retorna à decisão afetada. Depois de `maxCorrectionRounds` reprovadas, apresente causas e alternativas ao responsável.
7. Apresente resultado e pendências. `finalGate` e `requiredHumanApprovals` definem aceite final; decisões anteriores não o antecipam. Git, integrações e release seguem perfil e ambiente.

## Delegação e retomada

Cada tarefa recebe objetivo concreto, papel, fase, risco, raiz, fontes mínimas, caminhos de escrita, critérios/verificações, decisões aplicáveis, resultado esperado e condição de parada. Inclua `workItemId`/`runId` quando houver registro. Referências devem ser acessíveis ao trabalhador, sem presumir herança do contexto. Use [handoff](handoff.md) para a devolutiva.

Trabalhadores encaminham perguntas e pedidos de especialistas à sessão principal. Reutilize resultados válidos e divida explorações por perguntas distintas; não delegue o que já está resolvido. Encerre a exploração ao obter evidência suficiente para a pergunta, ou um impedimento que exija decisão/capacidade ausente. Não repita comando sem mudança de condição ou razão verificável para nova execução.

Mudanças e trabalhos extensos que precisam de retomada persistem estado no caminho do perfil. Consulta/revisão curta sem escrita pode terminar na resposta. Na retomada, confira perfil, arquivos, snapshots, decisões e efeitos incertos. Timeout/cancelamento não são sucesso; ação externa de conclusão incerta exige reconciliação antes de repetir.

Sem delegação real, registre execução sequencial. Revisão pelo próprio implementador é `self_review` e não satisfaz revisão independente exigida. Os arquivos orientam e os utilitários conferem consistência; controles reais de acesso, identidade e merge/release precisam ser impostos pelo ambiente.
