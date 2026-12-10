# Manter instruções eficientes

Referência para mantenedores, não leitura inicial de cada agente. Aplicada na versão 1.1.0.

## Decisões do pacote

- Identificar sessão principal ou fase delegada antes de carregar o processo completo.
- Manter guardrails compartilhados em `core/policy.md`, responsabilidade específica em cada papel e devolutiva comum em `core/handoff.md`. A stack contém diferenças técnicas, não cópias do protocolo inteiro.
- Carregar schemas de estado e decisões quando necessário à persistência/auditoria. Não esconder os invariantes de evidência de quem implementa ou revisa.
- Usar mapas locais de assunto → documento/seção. Bibliotecas extensas podem permanecer disponíveis sem serem injetadas integralmente.
- Delegar com objetivo, escopo, fontes, resultado esperado e condição de parada. Reutilizar evidência atual e evitar repetir exploração já suficiente.
- Manter exemplos concretos apenas quando esclarecem uma ambiguidade observada. Não impor contagem universal de palavras, tokens, ferramentas ou especialistas.
- Preservar gates, verificações obrigatórias, restrições de dados e autoria. Alterar a aplicabilidade dos checks exige decisão de política e suporte no validador; não é uma técnica de redução de prompt.

## Bases consultadas

[OpenAI, Harness engineering (11/02/2026)](https://openai.com/index/harness-engineering/) descreve uma experiência interna com entrada curta, conhecimento navegável e verificações mecânicas. Esse relato orienta a organização do kit; não exige copiar a arquitetura ou a autonomia daquele produto.

[Anthropic, Effective context engineering (29/09/2025)](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) recomenda informação pertinente, recuperação sob demanda e instruções claras. Aqui isso resulta em entrada por modalidade e referências por fase, preservando as restrições essenciais.

[GitHub, análise de mais de 2.500 repositórios (19/11/2025)](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/) destaca responsabilidade específica, comandos concretos, exemplos e limites. Neste pacote, comandos/versões ficam no projeto, e os papéis permanecem reutilizáveis.

[Gloaguen et al., Evaluating AGENTS.md, v2 (23/06/2026)](https://arxiv.org/html/2602.11988v2) encontrou custo médio maior sem melhora geral de resolução nas tarefas estudadas. O comprimento dos arquivos não explicou sozinho os resultados: instruções induzem trabalho adicional. O estudo se concentra em Python e não mede este kit nem seus controles corporativos. Não justifica remover testes ou guardrails.

## O que medir depois

Compare versões em tarefas equivalentes de consulta, correção, feature, revisão e retomada. Registre qualidade, violações de escopo, falsos positivos, retrabalho, chamadas de ferramentas, tempo e tokens quando o executor os fornecer. Registre separadamente tokens de entrada, saída e cache quando disponíveis. Contagens de palavras/caracteres e os testes estruturais do kit não demonstram economia de tokens ou melhoria de comportamento em uma extensão.

A homologação observa descoberta, delegação, leitura seletiva, restrições e retomada em cada executor. Os detalhes específicos desses executores permanecem em [adapters](../adapters/README.md); a escolha de modelo continua externa ao núcleo.
