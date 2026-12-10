# Revisão React + TypeScript

Aplique esta referência com o [papel de revisor](../../core/roles/reviewer.md). Priorize os riscos React presentes no diff e nos critérios:

1. Entrada não confiável, exposição de dados e decisões indevidamente tratadas como autorização no cliente.
2. Semântica, foco, teclado, nomes acessíveis e contraste.
3. Estado, efeitos, assincronismo, cancelamento e contratos, incluindo respostas obsoletas.
4. Limites entre apresentação, regras e acesso a dados; duplicação material.
5. Testes de comportamento, distinção entre mocks e integração, responsividade e fidelidade visual previstas no plano.

Uma preferência estética não é defeito. Fidelidade visual exige fonte e comparação pertinentes; uma captura isolada não comprova todos os estados. Não duplique apontamentos que uma ferramenta automática já resolve sem consequência material.

Devolva o parecer ao orquestrador pelo [contrato comum](../../core/handoff.md). Os critérios de bloqueio, evidência e independência pertencem ao núcleo; esta lista técnica não os substitui.
