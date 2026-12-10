# Distribuir e evoluir o kit

## Fonte e pacotes

Na versão 1.3.0, o repositório de distribuição mantém uma fonte comum em `runtime/`, as especializações em `stacks/`, as extensões em `extensions/` e o catálogo base em `roles.json`. O empacotador combina runtime, uma stack e as extensões explicitamente selecionadas. Ele gera o manifesto, o catálogo de papéis e o índice `extensions.md` do pacote. Arquivos compartilhados saem da mesma fonte; não há dois núcleos mantidos manualmente.

Cada consumidor recebe uma pasta `.agents/` autossuficiente. O checkout do distribuidor, sua posição no disco e a pasta coordenadora de outro projeto não são dependências de execução. Perfil, contexto de negócio, decisões, dados e evidências permanecem fora do pacote. Esta versão mantém uma stack por instalação; não converte o perfil para multistack.

A extensão `legacy-analysis` adiciona o especialista de legado e sua skill, mantendo os caminhos instalados das versões anteriores. Ao atualizar um projeto que usa esses recursos, inclua a extensão. Sem ela, o pacote base não registra nem referencia obrigatoriamente o especialista.

## Preparar uma distribuição

No checkout do distribuidor, com Node.js 20 ou superior:

```sh
node tooling/distribute.mjs pack --stack dotnet --output ./dist/dotnet-base
node tooling/distribute.mjs pack --stack react-typescript --extension legacy-analysis --output ./dist/react-with-legacy
```

Use pastas de saída novas. As opções de extensão são explícitas; o pacote gerado é o artefato copiável, não a pasta-fonte `runtime/`. Publique releases revisados no serviço escolhido pela organização. Publicação, permissões de acesso e autenticidade da origem são responsabilidades desse serviço; hashes locais não são assinatura.

## Instalar e atualizar

O distribuidor prepara um plano antes de alterar um consumidor. Os caminhos abaixo são exemplos relativos ao checkout do distribuidor; escolha a raiz real do projeto:

```sh
node tooling/distribute.mjs plan --stack dotnet --extension legacy-analysis --target ../my-api --output ./plans/my-api.json
node tooling/distribute.mjs apply --plan ./plans/my-api.json
```

Leia o plano e o diff antes de aplicar. O plano registra a seleção, a fonte e os estados anterior/novo dos arquivos. A aplicação reconfere fonte e destino, prepara o novo pacote e preserva a versão anterior. Divergência local ou mudança desde o planejamento requer reconciliação e novo plano. Um hash demonstra consistência dos bytes, não autorização humana ou autenticidade do publicador. Um único escritor por projeto continua necessário; não há promessa de transação atômica entre todos os arquivos e processos.

A instalação/atualização gerencia apenas o pacote `.agents/`. Não sobrescreve `agent-project.json`, `AGENTS.md`, `CLAUDE.md`, adaptadores, seu lock, contexto ou evidências. Em um projeto novo, execute `init` após receber o pacote; em projeto existente use `--propose` para reconciliar entradas, quando necessário:

```sh
node .agents/tooling/kit.mjs init --stack dotnet
node .agents/tooling/kit.mjs verify
node .agents/tooling/kit.mjs doctor
node .agents/adapters/generate.mjs all --check
```

Execute esses comandos na raiz do consumidor; para React use `--stack react-typescript`. Gere os adaptadores somente depois de revisar o preview. Conflitos preservam a configuração local. Retirar uma extensão exige revisar suas referências e os adaptadores antigos; o gerador recusa papéis ausentes do catálogo em vez de apagá-los silenciosamente. Consulte [adaptadores](../adapters/README.md) para a reconciliação.

Preserve o pacote anterior para recuperação e confira os estados antes de restaurá-lo. Nunca use a recuperação para sobrescrever modificações concorrentes. Registros antigos mantêm versão/hash originais; uma retomada reconcilia o contexto atual sem reescrever a história.

## Contrato de versão

- **Major:** altera formato do perfil/estado ou comportamento obrigatório que exige migração.
- **Minor:** acrescenta capacidade compatível, acompanhada de documentação e ensaios.
- **Patch:** corrige defeito ou esclarece instrução sem romper o contrato publicado.

`kitVersion` identifica o release compartilhado; `schemaVersion` identifica separadamente o formato dos dados. Mudanças de política, autoridade e permissões exigem decisão própria e não surgem como efeito colateral de atualizar conteúdo.

## Verificações de um release

1. Revisar processo, papéis, seleção de módulos e critérios técnicos; preservar as políticas dos consumidores.
2. Executar testes do distribuidor, tooling, adaptadores e cenários de [validation.md](validation.md).
3. Testar pacotes com e sem extensões em projetos sintéticos npm/pnpm e API .NET, incluindo conflitos, repetição, atualização e falha parcial.
4. Confirmar ausência de contexto particular, credenciais, caminhos desta estação e dependências de pastas externas; conferir igualdade dos arquivos comuns entre stacks.
5. Gerar arquivos LF e o inventário SHA-256; executar `verify` nos pacotes finais e revisar origem/notas de migração.
6. Homologar descoberta, delegação, revisão e retomada nos executores utilizados. Arquivos gerados e testes locais não comprovam esse comportamento.
7. Publicar pelo fluxo humano e pelos controles do serviço de repositório; o kit não concede autorização de release.

Convenções particulares pertencem ao perfil/contexto. Melhorias gerais retornam à fonte do distribuidor. Identifique derivações locais antes de atualizar; não recalcule hashes para mascarar divergências.
