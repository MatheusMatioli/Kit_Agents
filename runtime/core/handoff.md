# Devolutiva entre papéis

Retorne ao orquestrador este conteúdo compacto, omitindo campos vazios:

- **Status e conclusão:** resultado da fase e o que foi determinado ou alterado.
- **Referências:** arquivos/seções, diff e evidências acessíveis; não copie planos ou logs inteiros.
- **Verificações:** ID, resultado, execução própria (`executed`), evidência inspecionada (`observed`), relato (`reported`) ou não executada (`not-run`). Para comando executado, registre comando, diretório, resumo/referência da saída e código real.
- **Achados/bloqueios:** evidência, impacto, limitações e decisões ainda necessárias.
- **Próxima ação:** responsável e ação que permite continuar ou encerrar.

Estados por papel: analista e analista de legado `READY/NEEDS_INPUT`; arquiteto `TECH_READY/BLOCKED`; implementador `IMPLEMENTED/BLOCKED/PLAN_DEVIATION`; revisor `PASS/PASS_WITH_NOTES/FAIL`. Esses resultados não são gates humanos nem aceite do item.

Verificações obrigatórias são a união das exigidas pelo perfil e pelo plano; o plano pode acrescentar, nunca dispensar. Falha, relato sem comprovação ou indisponibilidade não sustentam sucesso. Evidência deve corresponder ao objeto atual; não reutilize resultado de outro estado sem conferir sua pertinência.

O orquestrador persiste a devolutiva conforme [evidence](evidence.md) quando houver registro. Consulte essa referência ao produzir/auditar registros, snapshots ou decisões; não é leitura inicial obrigatória de toda fase.
