---
name: develop
description: Conduzir demandas de desenvolvimento pelo perfil local, com rota própria para a sessão principal e para fases delegadas.
---

# Desenvolvimento no repositório

Identifique a entrada antes de carregar o processo:

- **Fase delegada:** aplique `.agents/core/worker.md` e o papel recebido. Execute somente a fase e devolva o resultado ao orquestrador.
- **Sessão principal:** aplique `.agents/core/workflow.md` e `.agents/core/roles/orchestrator.md`. Classifique consulta, investigação, revisão ou mudança.

Em ambos os casos, confira `AGENTS.md`, `agent-project.json` e `.agents/core/policy.md`. Se faltar perfil, use o onboarding de `.agents/README.md`, sem inventar comandos, fontes ou permissões. Se esses conteúdos já estão disponíveis e vigentes no contexto, não os leia novamente por rotina.

Use o mapa local indicado no perfil, quando houver, e as referências da stack pertinentes à fase. Especialidades adicionais são descobertas em `.agents/extensions.md` quando necessárias; não carregue todas as extensões por rotina. Carregue `.agents/core/evidence.md` ao persistir ou auditar estado, snapshots e gates; consultas curtas podem terminar na resposta.

Antes de implementar, confirme `verify` e `doctor` do tooling, ou reutilize evidência válida da mesma instalação/perfil/ambiente. Ferramenta indisponível deve ser registrada. O procedimento não concede acesso nem cria subagentes; essas capacidades dependem do executor.
