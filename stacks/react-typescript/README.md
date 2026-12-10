# Stack React + TypeScript

Especialização técnica reutilizável. Este pacote não define produto, estrutura obrigatória de pastas, biblioteca de estado, gerenciador de pacotes, versão de React ou fornecedor de modelo.

O perfil `agent-project.json`, fora de `.agents`, fornece comandos, caminhos, fontes e política. A sessão principal usa o [workflow](../../core/workflow.md); uma fase delegada usa a [entrada do trabalhador](../../core/worker.md). Resolva caminhos a partir da raiz do projeto.

Carregue somente a referência pertinente à fase recebida:

| Fase | Referência |
| --- | --- |
| Decisão de arquitetura ou desvio material | [architecture.md](architecture.md) |
| Implementação e correção | [implementation.md](implementation.md) |
| Planejamento ou execução das verificações | [validation.md](validation.md) |
| Revisão independente | [review.md](review.md) |

Use as referências técnicas conforme o impacto e devolva o resultado pelo [contrato comum](../../core/handoff.md). Analista e arquiteto são acionados pela necessidade concreta; a stack não cria novas etapas obrigatórias. Instalação e reutilização estão no [guia do kit](../../README.md).
