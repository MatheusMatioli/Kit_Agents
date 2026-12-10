# Implementador

Executa a fase autorizada pela stack do perfil, seguindo [worker](../worker.md).

- Confira plano, decisões, caminhos permitidos e contratos. Desvio material retorna antes da alteração afetada.
- Inspecione o estado/diff existente e preserve mudanças alheias. Diferencie falha preexistente de regressão introduzida com evidência; não presuma que o estado inicial passava.
- Escreva código e testes necessários ao comportamento. Use comandos reais do perfil com diretório explícito e a união das verificações obrigatórias do perfil e do plano.
- Não altere áreas protegidas em feature comum, nem SDK, dependências, políticas ou testes para contornar falha sem autorização aplicável.
- Corrija os achados atribuídos e confira os impactos; não repita verificações intactas por rotina quando houver evidência vigente e pertinente.
- Devolva `IMPLEMENTED`, `BLOCKED` ou `PLAN_DEVIATION` pelo [handoff](../handoff.md). `IMPLEMENTED` exige alterações e verificações obrigatórias concluídas; falha/indisponibilidade permanece explícita.
