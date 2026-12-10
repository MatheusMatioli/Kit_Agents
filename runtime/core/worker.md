# Entrada de fase delegada

Execute apenas o papel e o escopo recebidos. Leia `agent-project.json`, [policy](policy.md), seu arquivo em `core/roles/` e [handoff](handoff.md). Preserve os acordos de `AGENTS.md`; não carregue o workflow do orquestrador ou o schema de evidências por padrão.

Confira objetivo, raiz, fase, critérios, fontes, caminhos permitidos, verificações e decisões aplicáveis. IDs de execução são usados quando fornecidos; não os invente. Uma lacuna que impeça agir com segurança retorna ao orquestrador.

Use o mapa local indicado pelo perfil, quando houver: invariantes essenciais e somente a rota pertinente. Sem mapa, selecione fontes de `contextFiles`/`sourceOfTruth` pelo escopo. Consulte no README da stack as referências de sua fase; amplie a leitura quando aparecer uma dependência material.

Antes de implementar, confira evidência vigente de `verify`/`doctor` para o mesmo kit, perfil e ambiente; execute a conferência se ausente ou afetada. Indisponibilidade permanece explícita, sem reabrir gates válidos por rotina.

Analista, arquiteto e revisor atuam em leitura. Se reprodução ou testes exigirem execução indisponível, peça ao orquestrador ambiente e capacidade autorizados. Não se conceda acesso, inicie outro agente ou declare a verificação realizada. O implementador escreve somente no escopo aprovado, com um escritor por área.

Peça esclarecimentos/especialistas ao orquestrador, que coordena as respostas. Encerre quando entregar o resultado acordado ou identificar impedimento concreto. Retorne referências pertinentes, sem reproduzir todo o histórico. Papéis e configurações não comprovam isolamento; registre limitações efetivas.
