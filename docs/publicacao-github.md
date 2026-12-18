# Publicação no GitHub

Destino informado: [MatheusMatioli/Kit_Agents](https://github.com/MatheusMatioli/Kit_Agents).

## Atualizar a apresentação

O GitHub Pages publica a pasta `docs/` da branch `main` em [matheusmatioli.github.io/Kit_Agents/](https://matheusmatioli.github.io/Kit_Agents/). O arquivo `index.html` encaminha o visitante para a [apresentação](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html). O arquivo `.nojekyll` mantém a publicação estática.

1. Edite `docs/apresentacao/engineering-agent-kit.html` e abra o arquivo localmente para conferir a navegação.
2. Revise os arquivos de `docs/` antes de integrar a alteração à `main`. Tudo nessa pasta fica acessível pelo site.
3. Após a publicação, abra o [guia de instalação](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html#como-usar) e confira os downloads das duas stacks. Os ZIPs vêm de `packages/` na `main`.

## Histórico do primeiro envio

Em **09/12/2026**, a pasta local do produto ainda não tinha repositório Git. A consulta `git ls-remote` ao destino terminou com sucesso e não retornou referências anunciadas. Isso é uma observação daquele momento, não uma garantia de que o remoto continuará vazio. A visibilidade pública/privada não foi confirmada.

Esta preparação atualizou arquivos locais e documentação. Não executou `git init`, stage, commit, push, publicação de release ou GitHub Pages.

## O que deve acompanhar o código

Versione a fonte `runtime/`, `stacks/`, `extensions/`, `policies/`, `tooling/`, `azure/`, os ZIPs revisados em `packages/`, os catálogos, configurações do produto e a documentação. O HTML é um arquivo único e também deve entrar no Git.

O `.gitignore` exclui saídas em `artifacts/` e `dist/`, dependências, histórico de instalação, planos locais e arquivos de ambiente. Exemplos usam `*.local.json` porque os planos podem conter caminhos absolutos. Uma regra de ignore não examina conteúdo e não remove arquivos já rastreados.

Não acrescente credenciais, configurações globais de executores, logs brutos de sessões, dados de usuários ou cópias das aplicações consumidoras. O resumo portátil de homologação já está em [estado-atual.md](estado-atual.md).

## Decisões para o responsável

- Conferir visibilidade e participantes do repositório antes do primeiro envio. Este roteiro não altera essas configurações.
- Definir titularidade e licença/política de uso com a empresa. Nenhuma licença foi escolhida automaticamente; `private: true` em `package.json` não define a visibilidade do GitHub nem uma licença de uso.
- Definir responsáveis por revisão, proteção da branch e critérios de release. O pipeline Azure existente não vira GitHub Actions por estar hospedado no GitHub; esta preparação não adiciona automação remota.
- Manter homologação pendente claramente documentada. Não criar uma tag/release como se a validação nativa já estivesse completa.

## Primeiro envio, conduzido pelo responsável

Execute os comandos na **raiz do produto**, onde estão `product.json` e `tooling/`, nunca na raiz de uma aplicação consumidora.

Confirme antes que ainda não existe Git local e que o remoto não recebeu histórico:

```sh
git rev-parse --show-toplevel
git ls-remote --heads --tags https://github.com/MatheusMatioli/Kit_Agents.git
```

A falha “not a git repository” é esperada somente para a pasta ainda não inicializada. Se a primeira linha devolver outro repositório pai, ou a segunda exibir referências, pare este roteiro de criação: clone o remoto em outra pasta e reconcilie o conteúdo. Não use force push nem sobrescreva o histórico.

Se essas condições se mantiverem:

```sh
git init -b main
git remote add origin https://github.com/MatheusMatioli/Kit_Agents.git
node tooling/ci.mjs --output ./artifacts/pre-publicacao-001
git status --short --ignored
git add --dry-run .
```

Revise a lista de inclusão, os arquivos ignorados e os resultados. Use outra pasta de saída se a validação já tiver sido executada.

Depois da revisão dos arquivos:

```sh
git add .
git diff --cached --stat
git diff --cached --check
git diff --cached
```

Confira conteúdo e destinatário antes do envio. Se houver um arquivo indevido, retire-o do stage e ajuste a seleção; não publique para corrigir depois.

Somente após a revisão:

```sh
git commit -m "Import Engineering Agent Kit 1.4.0 and collaboration documentation"
git ls-remote --heads --tags origin
git push --set-upstream origin main
```

Se surgirem referências novas no remoto, ou o push for recusado, reconcilie o histórico antes de repetir. Não use `--force`. Configure sua própria identidade/autenticação Git pelos mecanismos habituais; não grave tokens em arquivos ou na URL do remoto.

## Orientação para o parceiro

Para testar o kit, comece pela [apresentação](https://matheusmatioli.github.io/Kit_Agents/apresentacao/engineering-agent-kit.html) ou pelo [README](../README.md). Para contribuir, consulte o [guia do colaborador](../CONTRIBUTING.md) e o [estado atual](estado-atual.md).

O [harness](harness.md) deve começar como proposta revisada e incremento local verificável. Autorização para contribuir no código não é aprovação para ampliar permissões, habilitar implementação remota ou publicar releases.
