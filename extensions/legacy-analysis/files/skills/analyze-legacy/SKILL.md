---
name: analyze-legacy
description: Investigar comportamento de sistemas legados em fontes autorizadas e transformar evidências em especificação ou cards locais, distinguindo fatos, inferências e decisões pendentes.
---

# Investigar legado

Use a rota `investigation` e o papel [legacy-analyst](../../core/roles/legacy-analyst.md). Uma fase delegada preserva o recorte recebido; a sessão principal coordena fontes e persistência conforme o perfil. Implementação posterior segue sua própria rota e decisões.

Parta da pergunta ou fluxo solicitado e do mapa local de contexto. Se faltar o sistema, versão ou fonte necessários, registre a dependência. Não amplie a busca para diretórios vizinhos por conveniência. Leia contexto de negócio apenas nas fontes do projeto; este procedimento não contém regras de um produto específico.

Trace somente o fluxo pertinente: entrada/ator, condições, cálculo ou transformação, persistência, integrações, efeitos, saídas e falhas. Quando houver SQL ou rotina de banco, distinga leitura de alteração, dependências e limites transacionais demonstrados. Código dinâmico, configuração ausente ou chamada externa não inspecionada permanecem lacunas. Execução depende do escopo e da capacidade autorizados; inspeção estática não comprova resultado executado.

Associe cada conclusão material à referência mínima verificável (arquivo e símbolo/trecho, documento e seção, versão quando disponível). Classifique a evidência como observada, inferida ou não verificada. Comportamento implementado e regra aprovada podem divergir: preserve a divergência e a fonte responsável por resolvê-la.

Quando a entrega pedir especificação ou cards, adapte o [modelo de entrega](assets/spec-and-cards.md) ao formato local, omitindo campos sem utilidade. Inclua cenários e critérios sintéticos suficientes para verificar o comportamento proposto. Não complete regras, contratos ou integrações desconhecidos com suposições silenciosas; cards com essas dependências permanecem pendentes para decisão/investigação.

Encerre quando a pergunta estiver respondida com evidência suficiente ou houver impedimento concreto. Devolva conteúdo e referências pelo [handoff](../../core/handoff.md). O trabalhador permanece em leitura; o orquestrador salva apenas os artefatos solicitados em `paths.workItems` ou no destino local explicitamente autorizado. Publicação em rastreador externo exige autorização própria.
