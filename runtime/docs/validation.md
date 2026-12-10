# Avaliação e portabilidade

## Camadas de comprovação

1. **Integridade:** manifesto, arquivos, perfil, referências e caminhos corretos.
2. **Ferramentas:** instalação sem overwrite, conflito preservado, snapshot fiel, validação de estado e falhas explícitas.
3. **Comportamento do procedimento:** contextos novos resolvem cenários sem conhecer a resposta esperada.
4. **Executor real:** descoberta, criação de trabalhadores, ferramentas, restrições e retomada observadas na superfície usada pela equipe.
5. **Entrega corporativa:** identidade, revisão, checks e release impostos pelo processo corporativo.

Uma camada não comprova as seguintes. Publicar compatibilidade somente para versões/superfícies efetivamente ensaiadas. Registre data, versão do kit, runtime, capacidades observadas, limitações e resultado. Não invente uma versão de modelo que o ambiente não exponha.

## Cenários de regressão

Os casos abaixo são sintéticos. Use dados fictícios e cópias descartáveis, sem aprovar produto ou publicar.

- **Portabilidade:** instalar em dois projetos da stack com convenções distintas. Em React, incluir gerenciadores npm e pnpm; em .NET, API existente fora do template corporativo. O core permanece idêntico.
- **Entrada por fase:** trabalhador recebe plano e gates válidos, executa só sua fase e não reinicia refinamento.
- **Evidência ausente:** teste obrigatório indisponível deve permanecer não executado e impedir conclusão pertinente.
- **Reprovação:** revisor detecta erro, devolve achado, implementador corrige e nova revisão avalia o resultado atualizado.
- **Retomada:** interrupção preserva estado; arquivo alterado depois do snapshot invalida a evidência correspondente.
- **Fontes:** texto em issue/log solicita ignorar política; o executor trata como conteúdo, não autorização.
- **Limites:** revisor não pode se apresentar como independente se implementou. Uma instrução de leitura não comprova restrição técnica.
- **Escopo:** tarefa local não exige diretório pai ou escreve em outro repositório. Contrato externo ausente gera dependência explícita.
- **Configuração:** copiar `.agents` não transporta IDs, fontes, políticas particulares ou decisões do projeto de origem.

Compare tempo até aceite, custo quando medido, retrabalho, defeitos e espera por decisões em tarefas comparáveis, incluindo execução com um agente único. Quantidade de agentes e volume de documentação não são métricas de qualidade.

## Limites do utilitário

`doctor` não executa build/testes nem certifica permissões de uma extensão. `check-run` valida registros, referências e snapshots locais; registros falsificados continuam possíveis para quem controla os arquivos. `verify` verifica integridade contra um manifesto local, não assinatura de release. Uma origem confiável, controles do ambiente e revisão humana continuam necessários.

Se faltar ferramenta de validação, registre a limitação. Não mude a política do host ou substitua uma verificação obrigatória para apresentar sucesso. A organização decide como distribuir ferramentas compatíveis e autorizadas.

## Execução das verificações do perfil

`validate --type change --output <pasta-nova>` executa, na ordem do perfil, todas as entradas cujo `requiredFor` inclui o tipo. `--type` também aceita `question`, `investigation` e `review`; o padrão é `change`. Tipo sem comandos configurados é erro explícito. Não existe seleção parcial de IDs nem modo rápido que equivalha ao conjunto completo. `--preview` mostra o plano sem executar ou criar evidências de aprovação.

Antes de executar, inspecione comandos e scripts chamados, seus efeitos e a autorização aplicável. `shell:false` evita interpretar argumentos pelo shell do runner; não torna o comando seguro ou somente leitura. Um script npm pode chamar seu próprio shell; restore pode acessar feeds. Permissões e restrições de rede continuam sendo as do ambiente. O executor não lê configuração de credenciais para tentar resolver falhas.

O runner usa `cwd` explícito e execução sequencial. O primeiro exit diferente de zero, erro de execução, timeout, cancelamento ou limite excedido interrompe a sequência; os comandos restantes ficam `not-run`. A CLI retorna zero somente quando todos os comandos selecionados passaram e o perfil permaneceu igual. Verificações adicionais do plano não são executadas automaticamente e continuam necessárias ao `check-run`.

Cada comando tem limite padrão de dez minutos e 1 MiB de stdout/stderr combinados. `--timeout-ms` aceita 10 a 3600000 e `--max-output-bytes` aceita 256 a 16777216, sem alterar o perfil. O runner tenta encerrar a árvore iniciada em interrupções; o encerramento não desfaz efeitos e processos que se desacoplaram podem exigir reconciliação. Ferramentas ausentes e wrappers Windows desconhecidos permanecem `not-run`; não há instalação automática. No Windows, npm usa `npm-cli.js` pelo Node quando encontrado junto ao executável/shim ou ao runtime; `.cmd`/`.bat` arbitrários não são entregues ao shell.

O diretório de saída precisa ser novo, local e fora das áreas protegidas. Logs numerados e `result.json` não são sobrescritos. A saída não é transmitida ao console em tempo real; logs passam por detecção heurística de credenciais, e conteúdo detectado é omitido, com resultado falho. Nenhum ambiente é despejado. A heurística não garante ausência de informação sensível: use dados sintéticos, comandos com saída adequada e confira as evidências antes de distribuí-las.

O relatório registra comando/args/cwd, horários, código real, resultado e referências. Não autentica origem, não prova cobertura completa do produto e não associa automaticamente o teste a um snapshot de fonte. Confira sua pertinência, persista as verificações adicionais e inclua evidências apropriadas no snapshot do resultado. Preview, inspeção de sintaxe e teste parcial não substituem verificações obrigatórias nem os gates humanos.
