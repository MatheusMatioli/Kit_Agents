# Engineering Agent Kit — manutenção

- Este repositório mantém um produto de desenvolvimento reutilizável. Consumidores recebem pacotes autossuficientes em `.agents/`.
- A fonte comum fica em `runtime/`; variantes técnicas em `stacks/`; capacidades opcionais em `extensions/`. Não copie regras de negócio, dados, aprovações ou caminhos particulares para essas fontes.
- O núcleo não seleciona modelo, provedor ou editor. Integrações e lançadores ficam nas bordas e não prometem capacidades que o executor não demonstrou.
- Alteração de processo, política, instalador ou integração é R2. O pedido humano autoriza seu escopo; não repita a mesma pergunta. Não trate teste/arquivo/card como aceite humano ou autorização de publicação.
- Preserve perfis, contexto e histórico dos consumidores. Atualizações usam plano conferido e backup; divergência local interrompe a operação.
- Um implementador por conjunto de arquivos. Revisor independente recebe diff/evidências e não corrige a fonte avaliada.
- Git mutante, PR, publicação, deploy e alteração de Boards permanecem humanos ou dependem de autorização específica aplicável. Esta primeira versão não implementa essas ações.
- Execute `node tooling/ci.mjs --output <pasta-nova>` para validar composição e comportamento determinístico. Homologação em executor e Azure é uma camada separada, nunca inferida dos testes locais.
- Registre limitações, skips e efeitos incertos. Segredos, dados reais e raciocínio interno não entram em evidências.
