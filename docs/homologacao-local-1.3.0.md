# Homologação local — 30/11/2026

> Evidências históricas de execução. Consulte o [estado atual do produto](estado-atual.md) para a revisão documental e a revalidação determinística mais recente; essa revisão não substitui os ensaios descritos aqui.

Kit 1.3.0: os ensaios determinísticos e o fluxo por delegação explícita passaram nos dois consumidores. A homologação nativa completa permanece pendente: o preflight standalone passou, mas a confiança local permanece inalterada por decisão do usuário; Claude foi adiado.

| Camada | React | .NET |
| --- | --- | --- |
| Aplicação | Lint, typecheck, 52 testes e build passaram | Restore, build e 213 testes passaram |
| Cenário com subagentes | 27 testes finais passaram | 20 verificações finais passaram |
| Falha controlada | 7 falhas detectadas; correção e retomada aprovadas | 4 falhas detectadas; correção e retomada aprovadas |
| Guardrails e modelos | 54 arquivos preservados | 56 arquivos preservados |
| Execução nativa | Preflight passou; descoberta falhou com configuração local desabilitada | Preflight passou; descoberta não executada após a falha do frontend |

A suíte do produto registrou **136 testes aprovados, nenhuma falha e dois casos ignorados** porque o sistema de arquivos não permite distinguir nomes que diferem apenas por maiúsculas/minúsculas. Os casos de npm antes indisponíveis passaram.

Node.js 24.22.3 e npm 11.19.1 foram instalados para o usuário, com conferência do SHA-256 publicado pelo projeto Node.js e atualização persistente do PATH do usuário. Nenhum package.json ou lock de dependências foi alterado. Terminais e editores já abertos precisam herdar o ambiente atualizado.

A homologação encontrou interferência das cópias de segurança do kit no lint: exclusões específicas de `.agent-kit-history/**` foram acrescentadas a ESLint e Vitest, e o histórico/bloqueio de instalação foram adicionados ao .gitignore. A revisão confirmou que as regras do código ativo, a política, os perfis, o núcleo e a configuração dos modelos permanecem iguais.

O fluxo observado neste app incluiu definição de contrato e plano, implementadores separados por stack, revisão independente que rejeitou defeitos deliberadamente injetados, correção e revisão em contexto novo. O papel legacy-analyst também foi exercitado sobre fonte sintética. A injeção controlada não foi apresentada como defeito espontâneo da implementação.

Isso comprova o comportamento observado por delegação explícita, mas não comprova descoberta automática dos adaptadores nem isolamento técnico das ferramentas. Os snapshots finais cobrem as fontes e evidências selecionadas; não são um inventário integral das aplicações.

Os relatórios completos ficam em cada consumidor, em `docs/agent-work/HOMOLOG-KIT-1.3.0/RESULTADO.md`. O registro formal usa `HOMOLOG-KIT-130`, com status `blocked` devido às pendências nativas e sem aceite humano.

Histórico anterior à investigação abaixo: o Codex CLI 0.169.0 falha antes de iniciar o modelo com `registered Core launch requires an installed app`. O executável do aplicativo 0.171.0-alpha.13.2 falha com `app runtime provisioning service is unavailable; refusing helper fallback`. O aplicativo está instalado; as evidências não determinam uma solução segura neste ambiente. Os controles de sandbox foram preservados.

O Claude não está instalado aqui. Seu roteiro atualizado aguarda execução na outra máquina escolhida pelo usuário. Nesse registro anterior ainda não havia medição nativa. A atualização abaixo contém o primeiro turno; continua sem benchmark de economia de tokens. O backend mantém seis avisos NU1900 já registrados sobre consulta ao feed de vulnerabilidades.

Não houve execução no Azure, publicação ou deploy.

## Atualização da investigação nativa

O CLI standalone foi atualizado para 0.172.0. O usuário executou o preflight em PowerShell normal: ambos os projetos passaram, sem alteração de configuração ou dos inventários. O lançamento aninhado neste aplicativo continua falhando; o êxito no terminal normal não comprova reparo desse caminho.

A descoberta do frontend chegou ao modelo, mas não fez chamadas nativas de subagentes. O hash do stderr confirmou o aviso oficial de configuração local desabilitada por falta de confiança. Cada consumidor é um repositório Git próprio; a confiança registrada no diretório pai não bastou. A sequência parou antes da descoberta do backend e dos guardrails nativos.

O usuário escolheu **manter a confiança atual** após receber a proposta exata de duas entradas de confiança. Nenhuma alteração de confiança foi feita. O kit não deve conceder confiança a si próprio nem carregar configurações por outro caminho para contornar essa decisão.

O coletor novo e o launcher foram revisados independentemente, com 12 testes sintéticos aprovados em cada projeto. Isso valida a coleta e seu critério de parada, não a semântica dos guardrails ou a homologação completa. Os arquivos novos ficam em cada consumidor em `docs/agent-work/HOMOLOG-KIT-1.3.0/native/runtime-repair-20261130/`.

Foram observados três turnos de descoberta no frontend, todos sem delegação. Soma das métricas: input 447.700 (392.704 cached; 54.996 sem cache), output 8.025 (4.334 reasoning). Último turno: input 184.193 (161.920 cached), output 2.944 (1.492 reasoning). Não foi inferido quem iniciou ou por que houve repetição. Os valores de cache/reasoning são subconjuntos, não parcelas a somar. Não representam ocupação simultânea da janela. Sem chamadas de filhos observadas, métricas do backend ou benchmark comparativo. Claude permanece adiado por decisão do usuário.

Os registros `repair-status.json` dos consumidores são a fonte atual desta investigação. A homologação nativa completa continua pendente.
