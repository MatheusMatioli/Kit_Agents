# Integrações opcionais

Esta é a única camada de registro específica dos executores. O núcleo não importa estes arquivos. Nenhuma configuração escolhe modelo, versão, fornecedor de inferência ou esforço de raciocínio: preferências permanecem no ambiente.

O orquestrador é a sessão principal orientada por `AGENTS.md`. Na versão 1.3.0, os adaptadores leem [roles.json](../roles.json), gerado com os quatro trabalhadores base — analista, arquiteto, implementador e revisor — e os papéis das extensões selecionadas. Eles entram por [worker.md](../core/worker.md), aplicam a política comum e o papel, e devolvem pelo [contrato de handoff](../core/handoff.md). Workflow e formatos completos de estado não são leitura inicial obrigatória dos trabalhadores. As especialidades instaladas e seus gatilhos aparecem em [extensions.md](../extensions.md); o catálogo não seleciona modelo nem concede permissões.

```sh
node .agents/adapters/generate.mjs all --check
node .agents/adapters/generate.mjs all
```

Também é possível selecionar `codex` ou `claude`. `--root <projeto>` é opcional; por padrão a raiz deriva da localização do kit, não do diretório corrente. O gerador exige o perfil inicializado. Arquivos existentes diferentes sem registro de gestão causam conflito; não há sobrescrita forçada. O lock `agent-adapters.lock.json` fica no projeto, fora da pasta copiável. Preferências pessoais e configurações não gerenciadas devem ser reconciliadas antes da adoção.

O gerador valida identificadores únicos, descrições, arquivos de papel e presença dos quatro papéis base antes de escrever. O catálogo deriva da fonte versionada do produto; não o edite apenas no consumidor. Se uma extensão for retirada e ainda houver seu adaptador `kit-*` ou sua entrada no lock, a geração é recusada, inclusive em preview. Não há remoção automática: preserve o release anterior, revise referências locais e remova/reconcilie somente os adaptadores e entradas do lock pertencentes à extensão retirada; então repita o preview. Arquivos de outros agentes permanecem preservados.

Execute o gerador com um único escritor no projeto. Ele confere conflitos antes de escrever, revalida os destinos e tenta recuperar suas próprias alterações em caso de erro; isso não constitui uma transação atômica do sistema de arquivos. Divergências de identidade/conteúdo são preservadas e reportadas para reconciliação. Os hashes do lock normalizam CRLF para LF nos textos gerados, permitindo checkouts com finais de linha diferentes sem tratar essa conversão como customização; o manifesto do núcleo continua verificando bytes exatos.

| Integração | Arquivos gerados |
| --- | --- |
| Codex | `.codex/config.toml` e um TOML por papel em `.codex/agents/`, com nomes `kit_<papel>` (hífens convertidos para sublinhados). |
| Claude Code | Uma definição por papel em `.claude/agents/`, com nomes `kit-<papel>`, e `CLAUDE.md` importando a entrada comum. |

## Capacidades por papel

| Papel | Configuração Codex | Configuração Claude Code |
| --- | --- | --- |
| Analista, arquiteto, revisor e demais papéis de extensão | Desativa `apps`, `plugins`, `memories` e `request_permissions_tool` no agente. Preserva shell para leitura local. | Permite somente `Read`, `Grep` e `Glob`. Sem shell, edição, escrita ou ferramenta de delegação. |
| Implementador | Herda as capacidades e permissões da sessão. | Permite `Read`, `Grep`, `Glob`, `Edit`, `Write` e `Bash`, sujeito às permissões da sessão. |

O perfil dos trabalhadores é local: fontes externas ou ferramentas adicionais são solicitadas ao orquestrador. No Claude, a lista do implementador também exclui delegação e conectores. Um teste/reprodução que precise executar comandos não cabe ao trabalhador de inspeção limitado a leitura; ele solicita ao orquestrador ambiente e executor apropriados. Evidência indisponível permanece pendente, inclusive quando impede o parecer.

No Codex, arquivos de agente não substituem o sandbox nem as permissões herdadas. Desativar alguns recursos não bloqueia toda escrita: shell, ferramentas de edição e MCP herdados podem continuar disponíveis. A restrição de não escrever permanece instrução de papel até ser imposta pelo ambiente; para exigir leitura tecnicamente, use uma sessão/ambiente de revisão com essa restrição e homologue o comportamento. Não desativamos o shell sem um mecanismo de leitura substituto, pois isso pode impedir acesso aos próprios arquivos do kit.

O gerador não altera modelo, esforço de raciocínio, sandbox, política de aprovação, autenticação, rede, configuração de conectores ou hooks. As listas e flags reduzem capacidades documentadas; não demonstram isolamento completo. Sem contexto de revisão separado, registrar autorrevisão. Nunca declarar independência por troca de nome nem aprovação humana por parecer técnico.

Após gerar, inicie uma sessão nova ou recarregue as definições conforme a versão do executor. Confirme que os papéis selecionados no catálogo estão disponíveis; peça uma investigação sintética delegada, uma revisão com falha, uma correção e uma retomada. Registre o resultado em `docs/agent-work/` conforme o perfil. Gerar arquivos e validar sintaxe não homologa essa execução.

Outro executor pode ler `AGENTS.md` e o procedimento explicitamente. Seu adaptador deve demonstrar descoberta, delegação, evidências e retomada. Não há promessa de compatibilidade automática com todo ambiente.

Formatos e limites consultados em 17/11/2026: [subagentes Codex — permissões e schema](https://learn.chatgpt.com/docs/agent-configuration/subagents), [subagentes Claude Code — ferramentas](https://code.claude.com/docs/en/sub-agents) e [instruções/importações Claude Code](https://code.claude.com/docs/en/memory). Mudanças desses formatos exigem revisão apenas desta camada. Testes do gerador verificam arquivos e conflitos; permissões efetivas e descoberta dos agentes continuam dependentes da homologação na versão instalada.
