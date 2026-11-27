# Página individual de pacote — auditoria e plano

## Escopo e ponto de partida

A rota /packages/detail/[packageId] é uma superfície de operação do grupo privado. A composição aprovada deve permitir ler etapa, custo, financiadores e pendências rapidamente e consultar a trilha de auditoria sob demanda. As quatro imagens anexadas definem hierarquia, sequência, proporções e densidade. Usar Geist, superfícies e bordas do tema do Loti, números tabulares e cor de ação reservada para controles.

A rota monta LogisticsPackageDetail. A tela de custos da compra em /packages/[trackingId] tem outro componente e fica fora da refatoração. O detalhe lê o pacote por /api/logistics/packages/[packageId] e o painel FreightFinancePanel lê /finance separadamente. Ambos carregam no cliente com o contexto ativo de workspace. O painel também consulta recargas da conta quando existe uma conta associada. O detalhe invalida o contexto logístico após as operações. A revisão do pacote dispara nova leitura do financeiro e o callback do painel também pode dispará-la. Na implementação, coordenar essas leituras para evitar respostas fora de ordem.

## Inventário e destinos

| Área | Origem e condições | Ações e destino proposto |
| --- | --- | --- |
| Identificação e progresso | Pacote, contagem de unidades, estado do conteúdo, estado logístico e retorno validado pela rota. Existem representações separadas do tracker por largura. | Preservar retorno e menu existente. Usar um tracker adaptável para Preparando, A caminho e Recebido, com estado atual acessível. |
| Logística | Etapa e revisão do pacote, rastreio e requisitos do comando. | Alterar etapa na superfície atual, com confirmação de regressão quando aplicável. Preservar os controles de rastreio e elegibilidade. |
| Conteúdo | Reservas, compras de origem, marcadores de categoria, manifesto e estado de fechamento. | Consultar produtos, abrir detalhe e galeria QC existente, editar composição, fechar e reabrir conforme as condições atuais. Se a lista for longa, deslocá-la para uma consulta acessível sem quebrar o alinhamento do card. |
| Financeiro operacional | Frete Brasil, taxa, Receita e suas confirmações, além do encerramento e dos registros legados. | Manter a superfície de custos e pagamentos, incluindo editar valores, confirmar pagamentos, corrigir registros e encerrar quando a regra permitir. Preservar links para financiamento e acerto. |
| Resumo e rateios | Projeção do custo dos itens e componentes do pacote. A ausência de um valor e zero explícito são estados diferentes. Rateios usam a avaliação por participante e custo dos produtos. | Colocar rateios no rodapé e reutilizar a consulta existente. Comunicar custo parcial, final e indisponibilidade sem alterar a projeção. |
| Financiamento | Pagamento vigente do frete, fontes individuais, taxa, custo histórico, conta conciliada, operações, devoluções e versões. A interface atual mostra fontes individuais sob Quem financiou. | Mostrar pagamento registrado e custo histórico com rótulos próprios. Até quatro participantes na prévia. Detalhes preservam lotes, fontes, moeda, base histórica, taxas, datas, responsáveis e registros anulados. Registro ou vínculo anterior fica acessível sem pagamento. Correção, devolução e anulação ficam no menu ou contexto do registro conforme a operação. |
| Acerto | Versão vigente, obrigações atuais, posição pessoal, política direta ou centralizada, conversão capturada e recibos. Depende do conteúdo fechado e pagamento ou versão aplicável para emitir. | Priorizar obrigações abertas. Exibir pagador, recebedor e saldo em linguagem natural. Preservar emissão, revisão e conversão. Manter registro de PIX onde a moeda, a conversão e a revisão permitirem, preservando os estados parcial e concluído. Uma obrigação pode ter vários recibos. |
| Memória de cálculo | Rateios capturados por unidade e versão de pagamento, consulta de alocações paginada, pesos, posições e conversão associada. | Entrada de consulta independente, com seleção da versão e paginação existentes. Preservar links para recargas de referência. |
| Histórico | Eventos logísticos, cobranças, manifestos, financiamento, versões de acerto, obrigações capturadas, operações, recibos e devoluções. | Central com categorias e versão vigente identificável. Manter anulação de recibo e devolução de excesso onde permitido. Preservar links diretos, inclusive cobranças e âncoras de acerto. |

O leitor atual de financiamento substitui todo o painel ao ocorrer erro e usa um texto de carregamento inicial. O detalhe já usa skeleton. A proposta é desenhar skeletons com as mesmas malhas da tela, preservar dados válidos durante revalidação, mostrar retry na região afetada e aplicar PendingLabel e bloqueio de repetição no controle efetivamente acionado. As operações continuam passando por prévia, confirmação e retorno do servidor conforme o fluxo existente.

## Invariantes e fronteiras

- Identidade do workspace e do pacote, autorização server-side, revisão esperada, idempotência e confirmação continuam nas rotas e serviços atuais. A camada financeira usa freightContext e freightWrite, com verificação de associação compartilhada quando a operação exige. Os controles devem refletir cada gate atual, inclusive pacote encerrado, conta ativa e conciliada, etapas e revisão pendente.
- Separar valor nativo do pagamento confirmado, base histórica em BRL, conversão capturada, saldo entre pessoas e custos do pacote. Total em aberto por moeda, sem conversão implícita. Taxa de recarga em BRL não pode virar principal em CNY. Somar fontes compatíveis por ID e moeda, sobre a versão vigente, mantendo os registros de origem. A devolução deve conservar seu significado como evento real e ter o tratamento do domínio vigente.
- A distribuição pode usar as participações nativas elegíveis, incluindo participantes fora da prévia, desde que todas sejam não negativas e conciliáveis com a base exibida. Expor texto acessível e usar cores determinísticas dos participantes compatíveis com o tema. Conferir a primitiva de avatar e a disponibilidade real de foto nos dados antes de projetar seu uso.
- Preservar alocações inteiras em unidades mínimas, movimentações, valores históricos, versões e snapshots. Usar os serviços e formatadores já existentes. As visualizações e animações não alimentam comandos ou cálculos.
- Manter galeria QC nos pontos já autorizados. Usar Button, Surface e as primitivas existentes de menus e carregamento. CSS e Web Animations API cobrem a estratégia de motion prevista sem nova dependência.

## Fases e validação

1. **Visão geral.** Colocar Logística, Conteúdo e Financeiro primeiro na ordem do DOM e Resumo de custos em seguida. No desktop, grid 65/35 com a coluna de três cartões e o resumo esticados pela mesma linha do grid pai. Distribuir altura disponível entre os cartões com mínimos naturais. Usar consultas de contêiner para voltar a uma coluna em largura insuficiente. Medir bordas de cima e de baixo, ordem de leitura e ausência de overflow.
2. **Gestão financeira.** Grid 50/50 com mesma geometria de cabeçalho, valor e rodapé. Empilhar com altura natural quando a região estreitar. Mostrar até quatro financiadores e uma prévia curta de pendências, com total e acesso aos registros completos. Testar participante repetido, muitos participantes, BRL e CNY simultâneos no acerto, pagamentos parciais, todos concluídos, revisão pendente, devoluções e permissões.
3. **Consultas e registros.** Abrir Memória de cálculo e Histórico em superfícies de primeiro nível, com categorias e links preservados. A consulta e a ação sobre um registro usam o mesmo nível modal, com foco restaurado ao voltar. Conferir paginação, versões e histórico antes de retirar entradas antigas.
4. **Motion.** Aplicar entrada discreta em cascata (stagger), crescimento horizontal da distribuição (bar grow) e transição curta do valor confirmado. Na primeira leitura, revelar o valor real a partir do skeleton. Em mudanças do mesmo valor lógico e moeda, interpolar apenas a camada visual do valor anterior confirmado até o novo, em unidades mínimas, com números tabulares. Expor o valor final imediatamente ao leitor de tela. Animar marcador logístico, barra e status após estado confirmado. Para registro de transferência, sinalizar sucesso na linha, atualizar saldo e preservar foco mesmo quando a obrigação sair da prévia. Reusar transições de Surface e menu, cancelar efeitos ao navegar ou receber nova atualização e desativar deslocamento e interpolação com movimento reduzido. Revalidação idêntica, troca de tema e falha de operação não reiniciam a entrada.
5. **QA e documentação.** Playwright em 360×800, 390×844, 430×932, 768×1024, 1366×768 e 1920×1080, claro e escuro, incluindo teclado, foco, zoom, nomes longos, cifras elevadas, rede lenta, erro e retry. Verificar alinhamentos com bounding boxes, overflow, navegação com hash e superfícies empilhadas. Cobrir concorrência, precisão, valores finais, ausência de animação em revalidação idêntica, cancelamento e reduced motion. Rodar lint, typecheck, testes de domínio e integração de frete/custos, E2E de pacotes e build em cópia isolada. Comparar deslocamentos de layout, tarefas longas e efeito no bundle. Usar apenas bancos sintéticos para writes de teste.

## Trabalho paralelo

Os pontos de edição previstos são logistics-package-detail.tsx, freight-finance-panel.tsx, CSS local novo para o detalhe e, se necessário, seletores existentes de pacote em orders.css e financial-forms.css. Extrair componentes somente dentro da funcionalidade. O workspace já contém alterações em globals.css, Surface, galeria QC, componentes de Pedidos, docs/06_DESIGN.md e configurações do Next/TypeScript. Reconsultar o diff antes de cada fase, manter as alterações da refatoração locais à rota e evitar scripts que sobrescrevem configurações do processo paralelo ao encerrar. Para documentação final, conferir a revisão do arquivo de design antes de incluir os novos padrões.

## Referências

- Relação de quem paga e quem recebe na consulta de saldos. [Splitwise](https://www.splitwise.com/)
- Adaptação ativa à preferência de movimento reduzido. [Motion](https://motion.dev/docs/react-use-reduced-motion)

## Evidência anterior à refatoração

- O CSS atual usa align-items: start na malha da visão geral. As colunas partem da mesma linha, mas a altura de cada uma depende de seu próprio conteúdo. A distância entre as bordas inferiores precisa ser medida com o pacote carregado.
- No acerto registrado em 24/11, a lista ocupa a largura disponível e exibe obrigações concluídas junto das pendentes. O histórico abre logo abaixo e alonga a mesma região. [Captura desktop existente](freight-ux-2026-11-24/01-acerto-desktop.jpg)
- O acervo também registra as pendências e o formulário de PIX no mobile. [Pendências mobile](freight-ux-2026-11-24/03-pendencias-mobile.jpg) · [PIX mobile](freight-ux-2026-11-24/02-pix-mobile.jpg)

## Pontos a confirmar antes da implementação financeira

- O leitor atual retorna fontes líquidas de devoluções para o pagamento vigente. O valor nativo gravado no pagamento é original. Depois de uma devolução, não usar o total original como denominador de uma barra construída com fontes líquidas. Rotular cada base de acordo com os dados e testar a reconciliação. A consulta de versões não deve prometer detalhes que o contrato atual não fornece. Se faltar uma linha histórica necessária, identificar o campo e submeter a alteração de contrato antes de fazê-la.
- A cor determinística já existe como favoriteAvatarTone e Avatar fornece iniciais. Reutilizar a lógica de identificação e os tokens correspondentes. Usar foto somente se houver dado autorizado e uma primitiva compatível.

## Riscos de regressão a observar

- Manter obrigações profundas acessíveis mesmo quando o registro ficar fora da prévia. Validar links por hash, foco e retorno entre consulta e ação.
- Se uma revisão falhar, preservar o conteúdo válido e impedir ações que dependem de dados mais recentes. Uma confirmação bem-sucedida seguida de falha na releitura precisa de feedback próprio.
- Na Fase 2, distinguir pacote sem acerto, acerto sem obrigações e acerto integralmente concluído. Contar obrigações e recibos conforme o rótulo, pois uma baixa parcial não encerra a obrigação.
- Na Fase 4, comparar valores da mesma identidade e moeda, sem interpolar na transição para desconhecido. Usar curto intervalo local para valores confirmados, transições de opacidade e transformações para distribuição e etapa. Testar mudanças rápidas com preferência reduzida ativada durante a navegação.

| Mudança visual | Parâmetros de referência para a Fase 4 |
| --- | --- |
| Valor atualizado | 350–600 ms, partindo da posição visual atual se chegar nova confirmação. Troca de moeda usa substituição visual. |
| Entrada dos grupos | 220–320 ms por grupo, com 35–60 ms de intervalo e duração total preferencial de até 450 ms. |
| Etapa logística | 300–450 ms após confirmação do estado. |
| Reorganização das pendências | 180–280 ms, com foco mantido ou restaurado em destino previsível. |
| Status, menus e drawers | 120–200 ms para status, 120–180 ms para menus e 220–300 ms para drawers, reaproveitando a primitiva compartilhada e seus tokens. |

### Baseline medido com Playwright

Usei uma cópia do código e um banco sintético isolado. O navegador carregou o detalhe do pacote de 30 unidades, o resumo parcial e o acerto vigente. Capturei a página completa em 390×844 e 1366×768 nos dois temas. As medições abaixo são do tema escuro.

- Desktop. O Resumo de custos começa em y=293 e termina em y=724. O Financeiro termina em y=781. A diferença de 57 px aparece abaixo do resumo nesse cenário. Qual coluna termina primeiro varia conforme o conteúdo, o que confirma a necessidade de esticar ambas pela mesma linha.
- Mobile. O resumo aparece antes do tracker e dos três cartões. A sequência aprovada coloca o resumo depois do Financeiro.
- Não houve overflow horizontal nas duas larguras medidas. O resumo mostrava Receita sem valor e custo final indisponível. O card Financeiro dizia que o pagamento ainda não estava confirmado enquanto o painel HubBuy mostrava pagamento confirmado. A Fase 1 deve explicitar a qual registro cada estado se refere.
- A validação da Fase 0 foi de navegação e leitura com dados sintéticos. A matriz de regressão e o build de produção pertencem à implementação.

[Desktop escuro](../../artifacts/package-detail-phase0/antes-dark-1366.png) · [Desktop claro](../../artifacts/package-detail-phase0/antes-light-1366.png) · [Mobile escuro](../../artifacts/package-detail-phase0/antes-dark-390.png) · [Mobile claro](../../artifacts/package-detail-phase0/antes-light-390.png)
