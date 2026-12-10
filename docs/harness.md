# Harness próprio: proposta de evolução

**Status: proposta interna para discussão. Não implementada e não aprovada como arquitetura final.** Este documento orienta a colaboração; não altera o workflow, os contratos atuais ou a autoridade dos agentes. O [estado atual](estado-atual.md) registra as capacidades entregues e as pendências.

Um harness é a camada de software que executa e acompanha o trabalho: inicia sessões, aplica limites, delega, coleta evidências, interrompe processos e permite retomada. O Engineering Agent Kit fornece instruções, critérios, contexto e utilitários de consistência. Hoje, o executor utilizado conduz as sessões; o produto não fornece um serviço próprio para essa execução completa.

## Separação proposta

```mermaid
flowchart LR
  H[Pedido e decisões humanas] --> R[Harness]
  K[Kit versionado + perfil do consumidor] --> R
  R --> A[Adaptador de execução]
  A --> E[Executor e modelo do ambiente]
  E --> P[Papéis necessários]
  P --> V[Resultados e evidências]
  V --> R
  R --> D[Próxima decisão ou resultado]
  S[Sandbox e identidade corporativa] --> R
  S --> E
```

| Camada | Responsabilidade proposta |
| --- | --- |
| Kit | Definir workflow, papéis, critérios das stacks, política e contratos de evidência. |
| Perfil do consumidor | Definir contexto, fontes, comandos, gates e caminhos daquele projeto. |
| Harness | Coordenar execução, estado, limites, delegações, concorrência, interrupção e retomada. |
| Adaptador de execução | Traduzir operações e resultados para o executor, informando suas capacidades reais. |
| Ambiente | Impor acesso a arquivos, rede e ferramentas; prover autenticação e isolamento. |
| Organização e pessoas | Autorizar escopo e decisões, autenticar aprovadores e governar integração/publicação. |

O harness deve **consumir o kit**, não manter uma segunda cópia de suas regras. Mudanças no contrato de evidências ou política exigem evolução explícita do produto. Modelo, provedor e editor continuam escolhas da integração e do ambiente.

O gerador existente em `runtime/adapters/` produz arquivos de configuração. Ele não é um SDK de execução nem oferece, por si só, APIs para iniciar, cancelar ou retomar sessões. O futuro adaptador de execução é uma necessidade desta proposta, ainda sem interface pública definida.

## Menor escopo útil

Começar localmente, em um consumidor por execução e uma stack por pacote. Uma primeira etapa com adaptador simulado permite testar a coordenação antes de depender de modelos ou credenciais. A primeira integração real deve trabalhar com investigação em leitura. Edição só entra depois de comprovar autoridade, isolamento, revisão e recuperação.

Os papéis continuam acionados pela lacuna da tarefa, sem fila obrigatória. A sessão coordenadora seleciona analista, arquiteto, implementador e revisor conforme necessidade; extensões só entram se instaladas. Sem delegação real, o resultado deve identificar execução sequencial. Uma única sessão não pode ser apresentada como revisão independente.

O kit atual pode continuar funcionando pelos executores existentes durante essa evolução. Não há necessidade de substituir a experiência local já disponível antes de demonstrar benefício.

## Capacidades e permissões

Antes de iniciar, a integração deve registrar o que consegue fazer e o que consegue impedir. Leitura, escrita, execução de comandos, rede, delegação, cancelamento e retomada são capacidades diferentes. A configuração declarada precisa ser confrontada com comportamento observado.

| Papel ou atividade | Limite desejado para o harness |
| --- | --- |
| Analista, arquiteto, revisor e análise de legado | Inspeção sem escrita na fonte. Reprodução que escreve caches deve usar executor/ambiente apropriado e autorizado. |
| Implementador | Escrita somente no escopo aprovado e execução apenas dos comandos autorizados pelo perfil/plano. |
| Orquestração | Coordenar escopo e decisões; não elevar a própria permissão nem tratar resultado técnico como aceite humano. |
| Integrações externas | Acesso delimitado por identidade e ambiente; nenhuma autorização derivada de texto de tarefa. |

Um escritor por conjunto de arquivos deve ser garantido pela coordenação e pelo isolamento disponível. Paralelismo exige escopos independentes e contratos estabilizados. Um papel de leitura não deve ganhar shell irrestrito apenas para contornar ausência de uma ferramenta.

Se o ambiente não conseguir impor uma restrição obrigatória, a execução deve parar com a lacuna identificada. Instruções Markdown, nomes de papéis, hashes e flags declarativas não substituem sandbox. Confiança de repositório e autenticação permanecem decisões do ambiente; o harness não deve concedê-las a si próprio.

## Estado, retomada e limites

Reutilizar o contrato de [estado e evidências](../runtime/core/evidence.md), hoje em schema 1.0. Um estado operacional adicional, se necessário, deve ser definido e versionado separadamente, sem mudar silenciosamente o significado do registro do kit.

A coordenação precisa relacionar item, execução, tentativa e trabalhador. O contrato existente já possui `workItemId` e `runId`; a identificação operacional de tentativas e trabalhadores ainda precisa ser desenhada. Não há uma API genérica aprovada para isso.

Antes de retomar, conferir versão do kit, perfil, fontes/snapshots, decisões aplicáveis e efeitos da tentativa anterior. Preservar histórico e identificar a razão de uma nova tentativa. Não reutilizar revisão ou aceite quando seu objeto mudou.

Limites operacionais precisam ser explícitos: concorrência, duração, repetição, exploração de contexto e custo quando mensurável. Eles não devem alterar por conta própria os limites de correção ou gates definidos no perfil. Ao atingir um limite, devolver evidência parcial e próxima decisão; não marcar sucesso.

Cancelamento deve atingir a árvore de processos e as sessões iniciadas pelo harness. Encerrar só o processo pai não comprova término dos filhos. Se o estado de uma ação ficar incerto, registrar e reconciliar antes de repetir. Escrita externa nunca deve ser repetida automaticamente apenas porque ocorreu timeout.

## Contexto e métricas

Delegar objetivo, fontes mínimas acessíveis, escopo, critérios, decisões e condição de parada. Usar o [contrato de devolutiva](../runtime/core/handoff.md), com referências compactas em vez de duplicar conversas e logs inteiros. O harness precisa assegurar que o trabalhador consiga acessar as fontes citadas.

Medir por execução e por trabalhador, quando o executor fornecer dados: duração, tokens de entrada/saída, cache, número de chamadas, correções e resultado. Registrar origem e campos ausentes. Tokens em cache podem ser subconjunto da entrada; não somá-los novamente. Consumo acumulado não equivale à ocupação simultânea da janela de contexto.

Comparações exigem tarefas equivalentes, mesma revisão do código, critérios de qualidade e condições de medição declaradas. Menor arquivo de instruções ou menos chamadas não prova economia nem melhor resultado. Não registrar raciocínio interno ou conteúdo sensível como telemetria.

## Evidências e decisões humanas

O harness deve distinguir evidência executada, inspecionada, relatada e não executada. Revisão precisa receber diff, critérios e resultados do objeto atual; uma resposta PASS sem lastro não encerra o fluxo.

Aprovação humana precisa ter fonte verificável, identidade autenticada, autoridade aplicável, objeto/revisão e condições. O formato local existente registra referências, mas não autentica pessoas. Um serviço corporativo para conferir essas decisões é uma capacidade futura; não está implementado no kit.

Conclusão técnica, saída zero, status de card e relatório do modelo não concedem aprovação humana. Publicação, merge e deploy requerem os controles da organização. O harness deve expor o que falta para avançar, sem inventar aceites.

## Etapas e critérios de aceitação

| Etapa proposta | Entrega mínima | Evidência para avançar |
| --- | --- | --- |
| 1. Local com adaptador simulado | Coordenação testável com respostas e falhas sintéticas, sem modelo e sem credenciais. | Rotas, delegações necessárias, gates preservados, falha de revisão, parada, retomada e ausência de falso sucesso. |
| 2. Executor real em leitura | Um adaptador para um executor/superfície, com capacidades e versão registradas. | Descoberta e delegação observadas, fontes acessíveis, escrita proibida recusada, cancelamento e métricas com origem. |
| 3. Mudança local controlada | Escopo de escrita isolado, checks e revisão independente em tarefa sintética. | Defeito controlado detectado, correção revalidada, retomada consistente e decisões humanas vinculadas ao objeto. Repetir nas duas stacks. |
| 4. Outro executor | Segundo adaptador respeitando os mesmos critérios e limites. | Homologação própria; diferenças de capacidade explícitas, sem relaxar controles para igualar resultados. |
| 5. Azure | Integração com pool/launcher e identidade corporativa. | Investigação por item sintético, leitura imposta, cancelamento, retenção e relatório verificados no ambiente real. |

Cada etapa deve entregar valor e pode revelar que o executor existente já atende a parte da necessidade. A ordem é uma proposta de trabalho, não um cronograma ou autorização para implementar todas as etapas.

## Relação com o Azure existente

A integração atual já possui um contrato de launcher em [docs/azure.md](azure.md), implementado em [azure/execute.mjs](../azure/execute.mjs). Ele recebe requisição/resultado por arquivos, é invocado sem shell e admite **investigação/proposta**, sem edição de produto, Git mutante, escrita externa ou execução de comandos do projeto.

Esse contrato não é um SDK genérico do futuro harness. Um harness pode futuramente atender ao contrato do launcher, desde que respeite o isolamento e os limites exigidos no pool. O launcher deve ser administrado fora do checkout; o texto do Boards não escolhe executável, permissões ou repositório.

A rota local de mudança proposta acima não amplia automaticamente a rota Azure. Implementação remota depende de evolução própria do protocolo, decisões humanas rastreáveis e controles operacionais homologados. Também não existe acionamento automático por evento do Boards entregue pelo kit.

## Decisões antes da implementação

Definir a primeira tarefa que justifica um harness, o executor inicial e o ambiente autorizado. Escolher onde persistir estado/evidências, quem valida decisões humanas, como isolar arquivos/processos e qual limite de consumo é aceitável. Identificar responsáveis pela manutenção e critérios de compatibilidade.

Registrar essas decisões antes de criar uma API pública ou prometer suporte amplo. O objetivo inicial é provar uma execução recuperável e verificável usando os contratos do kit.
