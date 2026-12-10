# Distribuição e ciclo de atualização

A fonte canônica é este produto. `runtime/` é combinado com uma stack, o preset corporativo e as extensões escolhidas. Os arquivos são normalizados para LF; o manifesto registra versão, stack, módulos e SHA-256. Nenhum caminho do distribuidor é necessário na execução do consumidor.

## Primeira instalação pelo ZIP

Extraia a distribuição da stack em uma pasta vazia. Copie `.agents/` para a raiz do projeto apenas quando o destino estiver livre. A partir dessa raiz, com Node.js 24, execute `node .agents/prepare.mjs`. A stack vem do manifesto do pacote.

| Situação | Como proceder |
| --- | --- |
| Terminal interativo | Confira a proposta de arquivos e comandos, depois confirme para gravar. |
| Prévia para revisão | Use `node .agents/prepare.mjs --check`. A execução sem terminal interativo também funciona como prévia por padrão. |
| Processo sem terminal interativo | Após conferir a prévia, use `--apply`. Repita a seleção de adaptador nas duas chamadas. |
| Apenas um executor | Acrescente `--adapter codex` ou `--adapter claude`. O padrão inclui os dois. |
| Arquivos de configuração divergentes ou instalação parcial | Confira os caminhos indicados, reconcilie o conteúdo existente e execute novamente. Para comparar o perfil e a entrada com o padrão, execute `node .agents/tooling/kit.mjs init --stack <stack> --propose` com a stack do pacote e compare `AGENTS.proposed.md` e `agent-project.proposed.json` com as decisões do projeto. |
| Dependência ou comando pendente | Leia os itens do diagnóstico, ajuste o ambiente ou o perfil e execute novamente. Confira o estado local antes de iniciar o primeiro prompt. |
| Projeto com uma instalação anterior | Siga o plano de atualização abaixo antes da preparação. A cópia de uma segunda pasta sobre a primeira pode misturar versões e extensões. |

Se o processo parar após criar o perfil, confira `AGENTS.md`, `agent-project.json` e os adaptadores listados antes de repetir a preparação. Um bloqueio de instalação remanescente exige conferir que o processo anterior terminou, como descrito em “Histórico e interrupções”.

Abra uma nova sessão na raiz da aplicação quando a configuração estiver pronta. O diagnóstico cobre arquivos e requisitos locais. A descoberta dos subagentes precisa ser observada no executor autorizado.

## Gerar as distribuições como mantenedor

`node tooling/bundles.mjs` gera os dois ZIPs básicos na pasta da versão em `packages/`. Use `node tooling/bundles.mjs --check` para verificar a correspondência entre a fonte e os pacotes versionados. Uma distribuição com o especialista opcional pode ser composta separadamente com `node tooling/bundles.mjs --extension legacy-analysis --output ./dist/legacy`. Preserve a extensão quando atualizar um consumidor que já a utiliza.

## Empacotar

```sh
node tooling/distribute.mjs pack --stack react-typescript --output ./dist/react-typescript/.agents
node tooling/distribute.mjs pack --stack dotnet --extension legacy-analysis --output ./dist/dotnet-legacy/.agents
```

O destino deve ser novo. Pacotes da mesma versão compartilham o mesmo núcleo. O manifesto não autentica a origem: receba o release de um canal corporativo confiável. Não recalculá-lo para esconder edição local.

## Instalar ou atualizar

```sh
node tooling/distribute.mjs plan --stack dotnet --extension legacy-analysis --target "C:/repos/MinhaApi" --output ./update-api.local.json
node tooling/distribute.mjs apply --plan ./update-api.local.json
```

O plano registra inventário anterior/novo, composição, raiz, fonte, versão e hash do perfil. Confira o diff e as notas do release. A aplicação reconfere fonte, pacote instalado e perfil; um plano obsoleto é recusado.

Somente `.agents/` é substituída. Perfil, contexto, código, registros, entradas de executor e adaptadores permanecem no consumidor. Depois, execute `verify`/`doctor` e use `generate.mjs all --check` para revisar os adaptadores. Sua atualização é explícita e preserva customizações mediante detecção de conflitos.

Arquivos modificados, desconhecidos ou ausentes na instalação bloqueiam a atualização. Não há opção `--force`. Reconcilie a intenção, devolvendo melhorias gerais ao mantenedor e guardando configuração de produto fora do pacote.

## Histórico e interrupções

A aplicação reserva `.agent-kit-install.lock/`, prepara um pacote no próprio volume e guarda a versão anterior em `.agent-kit-history/<id>/previous/`. O plano e o recibo ficam nesse histórico, fora do contexto inicial dos agentes. Não carregue backups como instruções ativas.

A troca usa renomeação de diretórios e conferência de conteúdo. Isso não é uma transação de sistema de arquivos imune a queda de energia ou a escritores que desrespeitem o lock. Um erro antes da ativação tenta restaurar o pacote anterior somente se o destino estiver livre e o backup íntegro. Um destino concorrente é preservado para reconciliação.

Após interrupção:

1. Interrompa escritores concorrentes e leia plano/recibo/erro da transação.
2. Compare `.agents/`, `prepared/` e `previous/` pelos inventários e hashes. Nunca apague uma versão divergente.
3. Se precisar voltar, preserve a versão atual separadamente e restaure o pacote anterior íntegro na raiz correta. Confira também compatibilidade com adaptadores; eles não são modificados pelo instalador.
4. Execute `verify` e `doctor`. Reconcilie um lock remanescente somente após confirmar que não há instalação ativa.

Downgrade automático e retirada automática de extensões não estão disponíveis. Retirar um módulo exige reconciliar instruções e adaptadores antes de uma migração deliberada. O gerador não apaga configurações antigas silenciosamente.

## Release

`product.json` identifica o release; `schemaVersion` identifica os contratos. Mudanças de schema/autoridade exigem decisão e migração próprias. Mantenha testes, revisão, notas e canal de origem confiável; não publique uma versão alterando seu conteúdo retrospectivamente.

O pipeline Azure produz artefatos verificáveis; autorização de release, identidade dos aprovadores, proteção de branch e autenticidade da distribuição pertencem ao serviço e à organização. Não são fornecidas por hashes locais.

## Migração 1.2.0 → 1.3.0

Instalações anteriores que contêm o especialista legado devem selecionar `legacy-analysis`. Seus caminhos instalados são preservados. São acrescentados `roles.json`, `extensions.md` e `policies/corporate.json`; o gerador passa a consumir o catálogo instalado. O workflow consulta as capacidades opcionais quando pertinentes.

Não são migrados nem recalculados aprovações/estados históricos. A política de risco e os valores dos perfis existentes permanecem iguais. A retomada de uma demanda confronta a versão atual e suas evidências antes de continuar.

## Integração dos arquivos gerados com o consumidor

Antes da primeira instalação, configure os scanners da aplicação para não tratar .agents/, .agent-kit-history/ e os dossiês sintéticos como código do produto. Preserve as regras aplicadas ao código ativo. O instalador preserva configurações locais e não edita ESLint/Vitest/Git por inferência.

Na homologação de 30/11/2026, backups contendo arquivos .mjs entraram no lint do frontend. A correção acrescentou somente .agent-kit-history/** às exclusões já existentes de ESLint e Vitest; nenhum diagnóstico do código ativo foi desabilitado. Acrescente .agent-kit-history/ e .agent-kit-install.lock/ ao .gitignore para não versionar cópias locais de atualização.

Depois de reconciliar esses diretórios, execute o comando de lint e os testes normais da aplicação. Um verify do kit não detecta essa interação com a configuração de cada projeto.
