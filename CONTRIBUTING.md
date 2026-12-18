# Contribuir com o Engineering Agent Kit

Este guia é para quem vai manter o **produto**. Para instalar o kit em uma aplicação, siga o [README](README.md) e o guia de [distribuição](docs/distribution.md).

## Primeira leitura

1. Leia o [estado atual](docs/estado-atual.md): o que existe, quais evidências estão disponíveis e o que ainda precisa de homologação.
2. Abra a [apresentação no navegador](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html). Para apresentar sem internet, abra o [HTML local](docs/apresentacao/engineering-agent-kit.html) na sua cópia do repositório.
3. Consulte a [arquitetura](docs/architecture.md) e as regras de manutenção em [AGENTS.md](AGENTS.md).
4. Para discutir um executor próprio, use a [proposta de harness](docs/harness.md). Ela delimita uma evolução, não uma capacidade já entregue.

## Preparar e validar o checkout

Use Node.js 24, a linha utilizada na validação deste produto. O contrato mínimo declarado é Node.js 20; isso não significa que toda versão ou sistema operacional tenha sido homologado. Os scripts usam módulos nativos do Node e **não exigem `npm install`**.

Na raiz do produto:

```sh
node --version
node tooling/ci.mjs --output ./artifacts/contrib-check-001
```

Escolha uma pasta de saída nova a cada execução. A CI recusa um destino existente e produz logs, resumo e quatro pacotes: .NET e React/TypeScript, cada um com e sem a extensão de legado. `artifacts/` é saída local ignorada pelo Git.

Esse comando cobre composição, instalador, contrato Azure, integridade e testes do runtime nos pacotes compostos. Não chama modelos nem Azure. Confira falhas e motivos de casos ignorados no resultado; não interprete um skip como aprovação do cenário.

A CI também compara os ZIPs versionados com a composição da fonte e usa o leitor de ZIP do sistema (tar.exe no Windows ou unzip no Linux/macOS) nos ensaios de extração.

Não é necessário instalar uma aplicação React ou .NET para testar o distribuidor. Para homologar o comportamento dentro de uma aplicação, são necessárias as dependências e as verificações daquele consumidor.

## Onde alterar

| Caminho | Responsabilidade |
| --- | --- |
| `runtime/core/` | Política, workflow, papéis, devolutivas e evidências comuns. |
| `runtime/skills/` e `runtime/templates/` | Entradas do processo e orientação de leitura. |
| `roles.json` | Catálogo dos quatro trabalhadores base; o orquestrador é a sessão principal. |
| `stacks/` | Critérios técnicos de cada stack. |
| `extensions/` | Capacidades opcionais, como análise de legado. |
| `policies/corporate.json` | Preset de novos consumidores, sem substituir políticas já instaladas. |
| `runtime/adapters/` | Geração das definições específicas dos executores. |
| `runtime/tooling/` | Inicialização, verificações e registros do kit instalado. |
| `runtime/prepare.mjs` | Preparação guiada do projeto após copiar o pacote. |
| `tooling/` | Composição, ZIPs, plano de atualização e CI do produto. |
| `packages/<versão>/` | ZIPs das duas stacks que acompanham o checkout. |
| `azure/` | Entrada por Boards e contrato de investigação/proposta com launcher externo. |
| `docs/` | Orientação para mantenedores, distribuição, evidências resumidas e apresentação. |

`runtime/` é fonte de composição, não uma instalação pronta. Arquivos como manifesto, catálogo instalado, referências de stack e lista de extensões são reunidos ao compor o pacote. Por isso, algumas referências dentro do runtime só se resolvem no pacote final; não tente corrigir isso copiando arquivos gerados para a fonte comum.

O **consumidor** recebe `.agents/` e mantém seu próprio `agent-project.json`, contexto, código, adaptadores e histórico. Melhorias gerais voltam para este produto; regras de negócio e decisões de uma aplicação permanecem na aplicação. Não use o perfil do Auditoria como template universal.

## Ciclo de uma contribuição

1. Delimite problema, comportamento esperado, impacto nos consumidores e critérios de verificação. Mudanças de processo, autoridade, instalador ou integração exigem revisão desse impacto.
2. Altere a fonte responsável. Preserve o núcleo independente de modelo, fornecedor, editor, credencial e caminho de máquina.
3. Valide os cenários afetados e execute a CI do produto em uma pasta nova. Quando um defeito real justificar um teste, o caso deve reproduzir o problema e verificar comportamento, não apenas espelhar a implementação.
4. Atualize a documentação quando a interface, o fluxo, a instalação ou uma limitação mudar. Atualize o HTML se a explicação pública do funcionamento tiver sido afetada.
5. Peça revisão independente com diff, objetivo e evidências. O revisor não corrige a fonte que está avaliando; uma correção volta ao implementador e precisa de nova conferência.
6. Apresente resultados e pendências ao responsável. Publicação, tag, merge e mudanças de permissões seguem a autorização e a governança do projeto.

Uma descrição de mudança deve registrar problema, resultado, arquivos/contratos relevantes, verificações executadas e limitações. Evidências devem corresponder à revisão atual. Preserve a distinção entre execução observada, resultado inspecionado, relato e cenário não executado.

## Escolher a verificação

| Alteração | Verificação pertinente |
| --- | --- |
| Distribuição, composição ou atualização | `node --test tooling/distribution.test.mjs`, seguido da CI completa. |
| Entrada/contrato Azure | `node --test azure/azure.test.mjs`, seguido da CI completa; os dados e o launcher desses testes são sintéticos. |
| Runtime, perfil, evidências ou gerador | CI completa, que executa os testes sobre pacotes compostos. Não execute os testes como se `runtime/` já fosse uma instalação. |
| Papéis, workflow ou critérios de stack | CI e revisão do conteúdo; mudança de comportamento requer ensaio real no executor aplicável. |
| Adaptadores e permissões | CI e homologação na versão/superfície real do executor, incluindo tentativas de ação proibida. |
| Apresentação HTML | Abrir offline e conferir navegação, controles, SVGs, tela pequena e impressão; validar fatos contra o estado atual. |

A CI determinística não comprova descoberta automática, delegação nativa, isolamento por papel, economia de tokens ou funcionamento no pool Azure. Registre essas camadas separadamente.

## Guardrails de manutenção

- Preserve gates, revisão independente, política do consumidor e um escritor por conjunto de arquivos.
- Não crie confiança local, credenciais, aceites humanos ou permissões pelo simples fato de instalar o kit.
- Não transforme instrução de papel em promessa de isolamento técnico. A restrição precisa ser imposta e testada no ambiente.
- Não edite manifesto ou evidências para esconder divergência. Planos obsoletos, conflitos e efeitos incertos devem ser reconciliados.
- Use dados sintéticos. Não versione segredos, perfis pessoais, logs brutos de sessões, backups ou planos com caminhos locais.
- Mantenha relatórios históricos identificados como históricos. Um teste posterior não altera retroativamente seu resultado.
- Não altere o conteúdo de uma release já distribuída sob a mesma identidade. Siga o ciclo de [distribuição e release](docs/distribution.md#release).

Para priorizar trabalho, comece pelas pendências do [estado atual](docs/estado-atual.md). Uma eventual implementação do harness deve ter escopo e critérios próprios; o kit pode continuar útil sem ela.
