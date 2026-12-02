# Estados de carregamento

Use o menor limite que corresponda aos dados que faltam. A espera inicial por contexto protegido pertence ao layout. A espera por uma rota pertence à área de conteúdo. A espera por dados independentes pertence ao componente. Ações ficam no controle que as disparou.

- **Inicialização.** Use `AppLoading` quando o contexto essencial ainda bloqueia a entrada. Preserve o tema resolvido no documento e o shell em navegações internas.
- **Página e componente.** Componha `Skeleton` com a malha, espaçamento e breakpoints já usados pela superfície. Marque as formas como decorativas e mantenha um `LoadingStatus` para a região que aguarda os dados.
- **Revalidação.** Mantenha dados válidos à vista. Com `keepPreviousData`, sinalize quando as linhas ainda correspondem à consulta anterior e desative apenas ações que dependem dos novos resultados. Exiba vazio após uma resposta válida. Localize erro e retry na consulta correspondente.
- **Ação.** Use `PendingLabel` para reservar o tamanho das duas mensagens. Defina `aria-busy` e bloqueie a repetição no controlador da operação. Use `LoadingIndicator` como elemento decorativo quando já existe nome acessível.
- **Processo.** Use `ProcessLoading` ou o indicador equivalente do fluxo, com total e contagem comprovados pela operação. Sem medidas reais, omita o valor. Mostre conclusão, erro ou resultado parcial no contexto da tarefa. A persistência após navegação deve refletir a capacidade efetiva do backend.

Mantenha as animações no CSS compartilhado e respeite a redução de movimento. O tempo de exibição de um indicador é independente da resolução da requisição e do bloqueio da ação. Use as consultas e mutações existentes e preserve as chaves de identidade e workspace. A [auditoria](audits/2026-11-26_LOADING_STATES.md) contém o inventário de rotas e o plano de validação.
