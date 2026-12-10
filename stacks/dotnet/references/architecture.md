# Arquitetura .NET orientada ao problema

Entrada da fase técnica, inclusive bootstrap e coordenação integrada. Leia `agent-project.json`, os acordos locais e as decisões pertinentes indicadas pelo perfil. Use primeiro requisitos, código, testes e decisões pertinentes; diferencie fato observado, norma aplicável, hipótese e lacuna.

## Percurso essencial

1. Identifique resultado, critérios, consumidores, dono das regras e efeitos. Separe complexidade de negócio, risco de dados/autorização, consistência, escala e operação: R2 ou enterprise não determinam DDD ou distribuição.
2. Inspecione o fluxo afetado e suas dependências reais. Preserve convenções saudáveis. Consulta/CRUD, comportamento de domínio e coordenação de integração podem coexistir; escolha a menor alteração que preserve correção e segurança.
3. Justifique decisões materiais: problema/fonte → alternativa simples → escolha → custo → verificação → gatilho observável de reavaliação. Não acrescente padrões por escala futura presumida nem remova abstrações úteis só por preferência.
4. Relacione riscos a garantias concretas: entrada, autorização, invariantes e persistência têm responsabilidades distintas. Checagem prévia não resolve corrida; rollback local não desfaz commit remoto; timeout não prova ausência do efeito.
5. Defina comportamento esperado, técnica de construção e testes/ambiente. TDD, caracterização e investigação atendem a dúvidas distintas; integração pode ser teste primeiro. Mock/coverage não substitui prova na fronteira relevante. Teste necessário indisponível permanece `not-run`.
6. Entregue tarefas, contratos, verificações e decisões pelo [contrato de devolutiva](../../../core/handoff.md). Cubra somente as áreas afetadas. O arquiteto define verificações; não presume executá-las durante a análise.

## Aprofundamento por decisão

Leia apenas a seção pertinente ao gatilho; o vínculo abaixo não manda abrir o arquivo inteiro. Expanda quando surgir risco ou dúvida material, sem teto que impeça verificar a solução.

| Quando precisa decidir/verificar | Referência |
| --- | --- |
| DDD, CQRS/mediação, abstração, persistência, transação ou distribuição | [Escolhas de desenho](design-choices.md), tópico correspondente |
| Dependências entre camadas, mecanismos de validação, execução/I/O, integração ou configuração | [Fronteiras e execução](architecture-details.md), seção correspondente |
| Técnica de desenvolvimento, fidelidade de testes ou risco sem verificação suficiente no plano | [Estratégia de testes](testing-strategy.md), seção correspondente |
| Comandos e registro de execução | [Validação](validation.md), ao preparar/executar a verificação |

Uma mudança local com desenho e testes adequados já conhecidos não precisa percorrer todos os guias. Isso não dispensa analisar o código nem as políticas obrigatórias. Na revisão, consulte detalhes para verificar a decisão/riscos, sem refazer automaticamente toda a fase técnica.

## Fontes e atualização

Para framework/provider, suporte, dependência ou afirmação técnica incerta, confira fonte primária da versão aplicável e registre o que sustenta. Confira suporte no horizonte de adoção; o kit não autoriza plataforma sem suporte nem migração automática. Fontes e explicações detalhadas ficam nos guias; exemplos de microserviço não impõem a topologia do produto.
