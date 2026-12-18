# Engineering Agent Kit

**[Abrir a apresentação no navegador](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html)** · [Ir direto à instalação](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html#como-usar)

Produto para padronizar desenvolvimento assistido por agentes em repositórios **.NET/ASP.NET Core** e **React/TypeScript**. Um núcleo comum coordena especialistas conforme a tarefa; cada projeto define contexto, comandos e política. Versão do kit: **1.4.0**.

A instalação funciona dentro do repositório consumidor, sem depender deste checkout. O núcleo não escolhe modelo. Adaptadores traduzem os papéis para executores compatíveis; descoberta, permissões, delegação e uso de contexto precisam ser homologados na versão/superfície utilizada. Arquivos de configuração não garantem execução em qualquer LLM.


## Usar em um projeto

1. Escolha o pacote da aplicação. [React/TypeScript](packages/1.4.0/engineering-agent-kit-react-typescript.zip) · [.NET/ASP.NET Core](packages/1.4.0/engineering-agent-kit-dotnet.zip)
2. Extraia o ZIP em uma pasta vazia e copie a pasta `.agents/` inteira para a raiz da aplicação. **Já existe uma pasta `.agents/`?** Preserve a instalação e siga o [procedimento de atualização](docs/distribution.md#instalar-ou-atualizar).
3. Na raiz da aplicação, use um terminal com Node.js 24 e execute:

   ```sh
   node .agents/prepare.mjs
   ```

   Confira a stack reconhecida, os caminhos, os comandos e as configurações dos agentes. Confirme a proposta para gravar os arquivos. Se o diagnóstico indicar pendências, ajuste os itens listados e repita o comando. Perfis e instruções já existentes requerem conferência quando houver conflito.
4. Abra a **raiz da aplicação** em uma nova sessão da ferramenta que você usa. Experimente: *“Em leitura, use o perfil deste projeto para identificar os comandos de teste. Cite as fontes e indique quais delegações realmente ocorreram.”*

A preparação usa Node.js localmente. Para gerar apenas as definições de um executor, acrescente `--adapter codex` ou `--adapter claude`. Sem essa opção, a proposta contempla os dois. Credenciais, confiança e permissões continuam sob controle do ambiente. Uma resposta com referências e as chamadas de delegação observadas ajudam a conferir o primeiro uso.

[Ver o passo a passo ilustrado](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html#como-usar) · [HTML para uso offline](docs/apresentacao/engineering-agent-kit.html) · [Detalhes de configuração e recuperação](docs/distribution.md)

## Contribuir com o produto

Leia o [guia de contribuição](CONTRIBUTING.md), o [estado atual](docs/estado-atual.md) e a [proposta de harness](docs/harness.md). Na raiz deste distribuidor, valide a fonte com `node tooling/ci.mjs --output ./artifacts/primeira-validacao` usando uma pasta de saída nova.

## Composição

| Fonte | Responsabilidade |
| --- | --- |
| `runtime/core/` | Risco, autoridade, orquestração, papéis, handoff e evidências. |
| `runtime/skills/develop/` | Entrada curta, com carregamento seletivo de contexto. |
| `roles.json` | Analista, arquiteto, implementador e revisor. |
| `stacks/` | Critérios específicos de .NET ou React/TypeScript. |
| `extensions/legacy-analysis/` | Investigação de legado, opcional; acrescenta um especialista. |
| `policies/corporate.json` | Política inicial recomendada para novos projetos. |
| `runtime/adapters/` | Conversão do catálogo para configurações dos executores. |
| `tooling/` | Composição reproduzível, plano, aplicação e testes. |
| `azure/` | Entrada por Azure Boards e execução por launcher corporativo. |

O pacote gerado mantém os caminhos conhecidos do kit anterior. Os perfis instalados continuam em schema 1.0. Um pacote contém uma stack; monorepositórios com múltiplas stacks exigem composição futura explícita.

## Política corporativa e autonomia

O perfil inicial exige gates funcional, técnico e final, revisão independente, um aceite humano final, dados sintéticos e até duas rodadas de correção. Git continua humano e escrita externa depende de autorização explícita. Esses são os valores conservadores já utilizados no onboarding, agora mantidos em uma fonte própria.

Ajustes aprovados pertencem ao `agent-project.json` e ao contexto do consumidor. Atualização do kit **não altera** esse perfil. O Auditoria mantém dois aceites finais. O preset não constitui aprovação corporativa formal nem substitui controles de acesso do ambiente.

## Azure desde a primeira versão

A integração recebe um ID do Azure Boards, lê os campos necessários e entrega a tarefa a um launcher corporativo já instalado/autenticado no pool. A primeira rota remota é investigação/proposta: não transforma o conteúdo do card em aprovação para implementar, não altera Boards e não cria PR.

Veja [preparação e limites do Azure](docs/azure.md). O pool e o launcher ainda precisam ser preparados. O exemplo de pipeline recebe o ID; disparo automático a partir de evento do Boards exige integração adicional. Nenhuma execução real no Azure está homologada por esta entrega.

O [pipeline do produto](azure-pipelines.yml) testa e empacota as duas stacks, com e sem extensão. Publicar um artefato de pipeline não equivale a aprovar uma release corporativa.

## Manter e atualizar

- [Instalação, atualização e recuperação](docs/distribution.md).
- [Arquitetura e decisões](docs/architecture.md).
- [Escopo, alterações e resultado desta entrega](docs/implementation-1.3.0.md).
- [Resultados da entrega inicial](docs/validation-1.3.0.json).
- [Homologação local e pendências atuais](docs/homologacao-local-1.3.0.md).
- [Processo instalado](runtime/core/workflow.md).

```sh
node tooling/ci.mjs --output ./artifacts/check-001
```

A saída reúne testes e quatro pacotes em pastas separadas. O diretório precisa ser novo. Os testes não iniciam LLM, não homologam subagentes nativos e não medem tokens de execução real.

O [guia de publicação](docs/publicacao-github.md) explica como atualizar a apresentação no GitHub Pages.
