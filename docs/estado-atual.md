# Estado atual do produto

Revisão documental: **09/12/2026**. Versão da fonte e dos pacotes: **1.4.0**.

Este é o ponto de entrada para conhecer o que existe, o que foi observado e o que falta comprovar. A revisão da documentação não representa nova homologação dos executores nem aceite de release.

## O que está implementado

- Dois pacotes ZIP para a primeira instalação, com preparação guiada na raiz do consumidor.

- Núcleo comum, catálogo de quatro trabalhadores e orquestrador na sessão principal.
- Composição de uma stack por pacote: .NET/ASP.NET Core ou React/TypeScript; análise de legado opcional.
- Plano revisável de instalação/atualização, inventários, detecção de divergências e retenção do pacote anterior.
- Perfil e contexto do consumidor separados do pacote; adaptadores para executores sem seleção de modelo no núcleo.
- Validadores e testes determinísticos de composição, instalação, gates e adaptadores.
- Entrada Azure Boards e contrato de launcher limitados a investigação/proposta, com templates e testes sintéticos.

O produto não contém um serviço próprio que execute e supervisione agentes. A [proposta de harness](harness.md) descreve uma evolução; não é uma capacidade entregue.

## Evidências e alcance

| Camada | Última evidência | Resultado e limite |
| --- | --- | --- |
| Preparação e distribuição 1.4.0 | 09/12/2026 | 150 aprovados, 0 falhas e 2 ignorados no Windows pela distinção de caixa. Os dois ZIPs finais foram extraídos, aplicados e reaplicados em aplicações sintéticas. A confirmação e o cancelamento também foram exercitados em terminal interativo. |
| Suíte histórica do kit 1.3.0 | 09/12/2026 | 136 aprovados, 0 falhas, 2 ignorados por distinção de caixa no filesystem Windows. Quatro composições verificadas: duas stacks, com e sem legado. Não inicia LLM nem Azure. |
| Aplicação React | 30/11/2026 | Lint, typecheck, 52 testes e build passaram; cenário sintético com 27 verificações finais. Não reexecutado nesta revisão documental. |
| Aplicação .NET | 30/11/2026 | Restore, build e 213 testes passaram; cenário sintético com 20 verificações finais. Seis avisos NU1900 preexistentes sobre consulta ao feed. Não reexecutado nesta revisão documental. |
| Fluxo por delegação explícita | 30/11/2026 | Contrato, implementação, revisão independente, defeito controlado, correção e retomada exercitados. Não comprova descoberta automática dos adaptadores. |
| Codex nativo | 30/11/2026 | Preflight standalone passou nos dois consumidores. Frontend chegou ao modelo sem delegação, com configuração local desabilitada por confiança; descoberta do backend e guardrails nativos não executados. |
| Claude e extensões IDE | Pendente | Claude aguarda a outra máquina; nenhuma homologação de extensão é inferida de testes no CLI. |
| Azure real | Pendente | Pool e launcher não preparados; eventos do Boards ainda não acionam o pipeline automaticamente. |
| Consumo de contexto | Sem benchmark | Há métricas históricas de turnos sem filhos no frontend; não permitem afirmar economia de tokens, custo por workflow ou ocupação da janela. |
| Aceite humano final | Pendente | Testes, revisão de agente e preparação para GitHub não constituem aceite de produto ou autorização de release. |

Os testes usaram Node.js 24.22.3 no Windows. A validação 1.4.0 cobriu 44 testes do produto e 53 aprovados em cada stack. O [resumo da versão anterior](validation-2026-12-09.json) documenta o resultado histórico 1.3.0. Os ZIPs compartilháveis estão em `packages/1.4.0/` e os logs locais em `artifacts/`.

## Guardrails que continuam valendo

- Cada consumidor mantém seu perfil. O preset exige um aceite final; os consumidores de referência preservam dois.
- Um escritor por escopo, revisão independente e gates aplicáveis; nenhum parecer de agente vira aprovação humana.
- Git mutante, PR, publicação e deploy permanecem humanos ou dependem da autorização específica aplicável. O kit não os implementa.
- Confiança, autenticação e permissões são decisões do ambiente. A decisão registrada foi manter a confiança atual; copiar o kit não transfere confiança nem autoriza contorná-la.
- O adaptador Codex não declara sandbox individual para os papéis de leitura. Instruções e flags não comprovam bloqueio de escrita. Restrição técnica e isolamento precisam de ensaio real.
- O núcleo não fixa modelo, fornecedor ou editor. Isso permite integrar executores, mas não garante compatibilidade universal.

## Ordem de continuidade

1. Concluir o onboarding do colaborador pelo [CONTRIBUTING](../CONTRIBUTING.md) e executar a suíte local.
2. Revisar a [proposta de harness](harness.md) e escolher um primeiro incremento delimitado; homologar primeiro em cenário sintético local.
3. Completar descoberta, delegação, restrições por papel, correção e retomada nos ambientes autorizados. Decisões de confiança continuam explícitas.
4. Medir tarefas equivalentes nas duas stacks antes de declarar economia de contexto.
5. Preparar e homologar o pool/launcher Azure; manter investigação/proposta até uma evolução revisada do contrato.
6. Definir responsáveis, visibilidade, licença, política de release e canal corporativo de distribuição.

## Como ler os registros antigos

- [Implementação 1.3.0](implementation-1.3.0.md), [validação inicial](validation-1.3.0.json) e [revisão inicial](review-1.3.0.json) são registros históricos da primeira entrega. Os 134 aprovados e quatro skips da validação inicial antecedem a resolução da falta de npm.
- [Homologação local de 30/11](homologacao-local-1.3.0.md) consolida os ensaios seguintes, a investigação nativa e a decisão sobre confiança.
- Os dossiês completos permanecem nos repositórios consumidores, em `docs/agent-work/HOMOLOG-KIT-1.3.0/`. Eles não acompanham este repositório de produto; nenhum comando de contribuição depende deles.
- A [apresentação HTML](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html) resume funcionamento e limites para o time. Sua data de revisão não muda a data dos ensaios das aplicações.
