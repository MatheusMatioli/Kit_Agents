# Acordos de desenvolvimento

- Esta raiz de código é autossuficiente. Confira `agent-project.json` e `.agents/core/policy.md`; preserve as restrições do ambiente.
- Identifique a entrada: fase delegada usa `.agents/core/worker.md` e seu papel; sessão principal usa `.agents/skills/develop/SKILL.md`. Não reinicie o processo ao receber uma fase.
- Use o mapa local indicado pelo perfil, quando houver, e somente referências de contexto/stack pertinentes. O schema de evidências entra ao persistir/auditar registros e decisões.
- Preserve autorizações específicas e gates válidos. Não fabrique decisões, testes ou independência de revisão. Um escritor por escopo; ações Git/externas seguem o perfil.
- Dependências de outro repositório são explícitas, sem exigir pasta coordenadora ou conceder acesso à sua árvore.
- Antes de implementar, confira `node .agents/tooling/kit.mjs verify` e `node .agents/tooling/kit.mjs doctor`, ou evidência vigente dessa conferência. Guia: `.agents/README.md`.
