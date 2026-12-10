# Arquitetura do produto

## Decisão

Manter os contratos existentes e introduzir uma fonte comum com composição determinística. O kit instalado permanece autossuficiente. Não acrescentar um framework de execução à biblioteca de instruções: o executor é uma integração com capacidades verificadas.

```mermaid
flowchart LR
  A[Núcleo e papéis comuns] --> P[Composição versionada]
  S[Uma stack] --> P
  E[Extensões escolhidas] --> P
  C[Preset corporativo] --> P
  P --> I[Pacote no repositório]
  L[Perfil e contexto locais] --> O[Orquestrador]
  I --> O
  O --> W[Especialistas necessários]
  W --> G[Checks e revisão independente]
  G --> H[Aceite aplicável]
  B[Azure Boards] --> X[Launcher corporativo]
  X --> O
```

O Azure é uma entrada/ambiente de execução. O núcleo não conhece token, pool ou modelo. Configuração de permissões não é substituída por instruções de papel. Na primeira integração Azure, somente investigação/proposta é admitida pelo contrato; expansão para mudanças precisa de decisões humanas rastreáveis e controles do ambiente.

## Contratos preservados

- `agent-project.json` e registros em schema 1.0.
- Uma stack por pacote; critérios existentes de .NET e React preservados.
- Entradas e caminhos de papéis instalados, inclusive legado quando selecionado.
- Quatro papéis base; arquiteto/analista entram por lacuna, sem fila obrigatória.
- Revisão pelo próprio implementador não satisfaz revisão independente.
- Política de projeto separada da política inicial de novos consumidores.
- Sem seleção de modelo, esforço, credencial ou fornecedor no núcleo.

## Limites deliberados

A primeira distribuição não implementa catálogo remoto, resolução transitiva de dependências, atualização por rede, assinatura de artefatos, rollback automático, módulos arbitrários de terceiros ou composição multistack. Suas necessidades devem ser comprovadas antes de ampliar o contrato.

Ferramentas como Spec Kit são referências para evolução de catálogos e lifecycle. Esta implementação preserva os formatos já usados pelos consumidores e acrescenta um utilitário local sem dependências npm; não representa benchmark comparativo nem conclusão de superioridade.

## Compatibilidade verificável

| Camada | O que comprova |
| --- | --- |
| Integridade e composição | Arquivos esperados, módulos e hashes. |
| Testes determinísticos | Inicialização, conflitos, atualização, gates e execução de checks sob entradas sintéticas. |
| Sessões reais no executor | Descoberta, delegação, revisão, correção, retomada e limites efetivos. |
| Azure real | Identidade, pool, rede, launcher, autenticação e artefatos. |

Uma camada não aprova as seguintes. O consumo de contexto só pode ser comparado em tarefas equivalentes executadas de fato; tamanho dos arquivos e testes offline não medem tokens do workflow.
