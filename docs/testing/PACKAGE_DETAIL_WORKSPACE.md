# Detalhe do pacote

A rota de detalhe organiza a leitura em visão geral, gestão financeira e consultas. A largura do próprio conteúdo determina a mudança para uma coluna. A visão geral usa uma proporção 65/35 no desktop, com os três cartões operacionais à esquerda e o resumo na mesma linha do grid. A gestão financeira usa uma malha de duas colunas, com cabeçalho, valor, corpo e rodapé compartilhando as linhas do grid. Em uma coluna, cada cartão tem altura natural.

## Dados exibidos

- O resumo apresenta o custo parcial ou final e identifica componentes pendentes. Os rateios por pessoa continuam no rodapé.
- O financiamento mostra o pagamento na moeda registrada e a base histórica em BRL. A prévia agrupa fontes vigentes de principal por participante e preserva as fontes individuais na consulta. A taxa registrada fica no rodapé. Após devolução, a base líquida da distribuição é identificada separadamente. Taxas em BRL nunca entram na distribuição de principal em CNY.
- O acerto mostra saldos em aberto por moeda e até duas obrigações com a frase “Deve pagar a”. O acesso a todos os acertos preserva valores emitidos, recibos, conversão e versão vigente. Registrar transferência abre a prévia da operação existente.
- A memória de cálculo consulta a matriz capturada por pagamento, em páginas de até 100 parcelas. O histórico agrupa movimentações, versões de manifesto, financiamentos, devoluções e acertos. Correções e anulações mantêm suas confirmações e permissões de origem.

## Movimento e carregamento

A entrada em cascata usa opacidade por 230 ms, com intervalos de 38 e 75 ms entre as regiões. O valor financeiro inicial revela os dados carregados. Alterações do mesmo valor lógico e moeda têm interpolação visual de 420 ms com desaceleração cúbica e dígitos tabulares. O texto acessível expõe imediatamente o valor final. A distribuição revela a barra em 360 ms e transiciona a geometria dos segmentos com transformações quando a composição muda.

O progresso logístico usa transição de 340 ms para os conectores e 160 ms para as cores de estado. O registro bem-sucedido de uma transferência atualiza o resumo, apresenta uma confirmação localizada e reposiciona as pendências em até 220 ms. Falhas preservam o fluxo de revisão e mostram feedback de erro. Menus e consultas usam Radix e as superfícies compartilhadas de Loti.

Skeletons identificam a primeira leitura do painel financeiro. Durante revalidação, manter os dados carregados e mostrar erro e retry na própria região. Movimentos usam CSS ou Web Animations API. Cada animação acionada por dados tem cancelamento local, e a preferência por movimento reduzido elimina interpolação e deslocamento.

## Validação local de 26/11/2026

O Playwright carregou o build de produção em uma cópia do repositório e em bases sintéticas. Em 360×800, 390×844, 430×932, 768×1024, 1366×768 e 1920×1080, claro e escuro, não houve rolagem horizontal. Quando há duas colunas, as bordas da visão geral e as bordas e rodapés da gestão ficaram alinhados, com tolerância de 1 px. No pacote de 30 unidades, a diferença anterior de 57 px entre as bases da visão geral passou a 0 px em 1366×768.

O teste com 20 financiadores simulados verificou quatro nomes na prévia e vinte na consulta. A mesma execução verificou skeleton durante a resposta atrasada, movimento reduzido, abertura e fechamento pelo teclado, paginação inicial da memória de cálculo e acesso às versões no histórico.

O build de produção passou. A seleção de testes unitários, de integração e migração ligados a pacote e frete passou com 63 testes. O cenário de correções verificou anulação de financiamento, rastreabilidade e restituição de excesso em base descartável.

Na primeira leitura local, as duas amostras de deslocamento de layout foram diferentes. Uma registrou soma de 0,333 em entradas de deslocamento e três tarefas longas até o painel financeiro aparecer. A repetição com o mesmo build não registrou deslocamentos. As amostras não permitem concluir ganho de performance em relação ao baseline.

### Capturas locais

- Desktop. [Antes escuro](../../artifacts/package-detail-phase0/antes-dark-1366.png) · [Depois escuro](../../artifacts/package-detail-phase0/depois-dark-1366.png) · [Depois claro](../../artifacts/package-detail-phase0/depois-light-1366.png)
- Mobile. [Antes claro](../../artifacts/package-detail-phase0/antes-light-390.png) · [Depois claro](../../artifacts/package-detail-phase0/depois-light-390.png) · [Depois escuro](../../artifacts/package-detail-phase0/depois-dark-390.png)
- Consultas. [Memória de cálculo](../../artifacts/package-detail-phase0/memoria-calculo.png) · [Histórico](../../artifacts/package-detail-phase0/historico-pacote.png) · [20 financiadores simulados](../../artifacts/package-detail-phase0/financiadores-20-mobile.png)

O cenário E2E final validou financiamento, conversão, recusa de uma transferência sem feedback de sucesso, confirmação de transferências, saldo final de R$ 0,00 e passagem do pacote para A caminho. [Gravação do cenário sintético](../../artifacts/package-detail-phase0/fluxo-pacote.webm)

A suíte ampla ainda apresentou falhas nos testes de concorrência com processos Node independentes de exclusão de contas HubBuy e de reembolsos de produtos. Na última repetição desses dois arquivos, 2 testes passaram e 13 falharam. O diagnóstico e as alterações desta refatoração ficaram restritos à apresentação do pacote.
