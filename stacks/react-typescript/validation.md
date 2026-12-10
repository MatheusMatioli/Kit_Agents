# Verificação React + TypeScript

Consulte `agent-project.json`, o manifesto de dependências e o lockfile. Execute os comandos declarados a partir do diretório indicado. Não presuma npm, outro gerenciador, nome de script ou disponibilidade de navegador apenas porque a stack é React.

Execute a união das verificações obrigatórias do perfil e do plano; o plano pode acrescentar, não dispensar. Ao preparar o perfil, selecione comandos reais para lint, tipos, testes em modo não interativo e build conforme o projeto. Ausência de script é lacuna a resolver, não sucesso nem dispensa automática.

Conforme o impacto, verifique:

- comportamento observável e regressões das áreas afetadas;
- estados de carregamento, vazio, erro, recuperação, sucesso e cancelamento;
- teclado, foco, nomes acessíveis, contraste e responsividade;
- formulários, navegação, estado e atualização assíncrona;
- tratamento de entrada, exposição de dados e decisões que dependem do servidor;
- compatibilidade do contrato de integração e diferenças entre mock e ambiente real;
- fidelidade visual quando houver fonte acessível e aprovada, sem prometer equivalência que não foi medida;
- erros de console e efeitos inesperados quando houver verificação em navegador.

Registre resultados conforme o [contrato comum](../../core/handoff.md), vinculados ao objeto verificado. Inspeção manual identifica método e observações; a verificação visual indica quais estados e dimensões foram avaliados.

Use dados permitidos pela política. Indisponibilidade de navegador, contrato ou serviço permanece explícita: não substitua integração real por mock para satisfazer uma checagem obrigatória. Testes que geram caches ou build precisam do ambiente de execução autorizado pelo orquestrador.
