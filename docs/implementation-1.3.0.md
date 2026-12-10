# Implementação 1.3.0 — 30/11/2026

> Registro histórico da primeira entrega. A ausência de npm descrita abaixo foi resolvida posteriormente. Consulte o [estado atual](estado-atual.md) para a situação consolidada e preserve estas contagens como evidência da etapa original.

Pedido autorizado nesta conversa: iniciar a refatoração do produto de agentes, mantendo independência de modelo e guardrails. Escolhas confirmadas: nome corporativo reutilizável, perfil corporativo ajustável, Azure desde a primeira versão e entrada por Azure Boards. O pool ainda precisa ser preparado.

## Critérios desta etapa

- Fonte canônica separada dos repositórios consumidores; nenhuma dependência runtime de pasta coordenadora.
- Pacotes para .NET e React/TypeScript, com análise de legado opcional.
- Catálogo de papéis independente de executor.
- Preset corporativo sem substituir as políticas locais.
- Plano revisável, atualização com detecção de conflitos e retenção do pacote anterior.
- Integração Azure documentada e testada offline, distinguindo preparação de homologação.
- Perfis, contexto, código e histórico dos dois consumidores preservados.
- Testes determinísticos e revisão independente antes da aplicação local.

## Escopo de escrita

Novo produto `engineering-agent-kit/`; pacotes `.agents/` e dossiês desta atualização nos dois consumidores. Adaptadores somente se sua geração revisada indicar mudança necessária. Nenhuma ação Git mutante, publicação remota, instalação de executor ou alteração de permissões da estação está incluída.

## Plano

Extrair conteúdo comum e legado; gerar pacotes; testar composição, onboarding e atualização; revisar independentemente; aplicar planos nos dois consumidores preservando perfis e política; registrar resultados e pendências.

## Aceite

O pedido autoriza executar esta manutenção. Não constitui aceite final do produto, homologação dos executores nem aprovação de release. Os dois aceites humanos finais exigidos pelos consumidores continuam pendentes até decisões reais sobre o resultado entregue.

## Entrega verificada

Fonte do produto criada e pacotes 1.3.0 instalados nos dois consumidores, com extensão de legado. Os 31 arquivos comuns coincidem. Perfis, política de risco e configurações Codex preservados; descrições YAML dos trabalhadores Claude delimitadas por aspas, sem alterar instruções/ferramentas.

A [validação registrada](validation-1.3.0.json) contém 134 testes do kit aprovados, 4 ignorados e nenhuma falha. A [revisão independente](review-1.3.0.json) encontrou três problemas, corrigidos e reavaliados. O backend passou restore, build e 213 testes. No frontend, os checks permanecem pendentes por ausência de npm.

Pool/launcher, acionamento automático por evento Boards, homologação nativa, consumo real de contexto e aceites humanos finais continuam pendentes. Não houve publicação remota.
