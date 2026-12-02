# Estados de carregamento do Loti

26 de novembro de 2026 · auditoria e implementação autorizada.

## Diagnóstico

1. **Acesso inicial à área protegida.** `(app)/layout.tsx` espera sessão, ativação e `getData()` antes de montar o shell. O fallback atual está abaixo desse layout. A navegação posterior pode manter o shell, mas o fallback neste nível não cobre a espera anterior à montagem. A recuperação de sessão já diferencia expiração e indisponibilidade.
2. **Estrutura genérica.** `LoadingState` combina texto, indicador e três linhas opcionais. O mesmo desenho atende rotas e componentes com estruturas diferentes. O CSS já usa tokens de superfície e desliga animação com movimento reduzido.
3. **Revalidação confundida com espera inicial.** Pedidos combina `isPending` com `isPlaceholderData` e renderiza três linhas mesmo quando a resposta anterior continua disponível. Pacotes logísticos também usa `keepPreviousData`. Filtros e paginação precisam sinalizar a atualização da lista anterior e proteger operações que dependam do novo resultado.
4. **Escopos diferentes compartilham bloqueio.** `WorkspaceProvider` combina um contador de mutações com um `busy` agregado e um estado de troca de espaço. Alguns consumidores usam esse sinal para controles sem dependência mútua. É preciso distinguir conflito de escrita, pendência local e troca de contexto. A proteção local existente em Pedidos e os guardas de workspace são pontos de partida.
5. **Feedback fragmentado.** Formulários, consultas manuais, React Query e o fluxo QC possuem convenções próprias. A galeria pode exibir feedback no conjunto, na miniatura, na foto original e na paginação. Cada anúncio deve pertencer à região que aguarda dados. Extratos e rastreabilidade precisam terminar em sucesso, vazio confirmado ou erro recuperável.
6. **Processos têm contratos distintos.** Importação QC tem componente próprio de progresso. A semântica de etapas e contagem precisa ser vinculada ao que o fluxo efetivamente observa. A possibilidade de sair da rota e consultar tarefas depende do ciclo de vida real da operação; o plano não pressupõe uma fila persistente.

## Inventário e estratégia

| Superfície e rotas | Operações a cobrir | Base atual e proposta |
| --- | --- | --- |
| Entrada `/` e sessão | Redirecionamento, ativação, expiração, indisponibilidade, troca de espaço | Preservar guardas e retornos. Suspense acima da inicialização protegida, fallback com marca oficial e tema já resolvido. Validar que o fallback não reaparece em navegação interna. |
| Marketing `/landing`, `/ferramentas`, `/ferramentas/[slug]`, `/enebinha` | Navegação, imagens, conteúdo sob demanda e formulários quando existentes | Reservar proporções dos assets. Conteúdo disponível entra direto. Indicador apenas em regiões com espera observável. |
| Autenticação `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/invite/[token]` | Login, cadastro, reenvio, recuperação, redefinição, validação e aceite | Formulários com pendência contextual; convite com fallback dentro do painel. Preservar a composição orbital e a alternativa estática do login. |
| Favoritos `/favorites` | Lista/Cards, busca, filtros, coleções, editor, exclusão, importação e adição à compra | Utilizar a estrutura da refatoração em curso. Busca e filtros locais são imediatos. Reservar o editor e as linhas/cards reais; processo de importação limitado ao que o fluxo mede. |
| Compra atual `/purchase` | Produtos, participantes, valores, quantidades, adição, remoção, finalização, ações em lote | Compor linhas de produtos e resumo na mesma malha da tela. Pendência por ação e bloqueio compartilhado quando a integridade da compra exigir. |
| Pedidos `/orders`, `/orders/[orderId]` | Lista, busca, ordenação, paginação, detalhes, recebimento, reserva, seleção e destinos | Manter React Query, chaves e AbortSignal. Fallback estrutural na primeira consulta; na troca de critérios, manter as linhas anteriores com indicação local e restringir ações dependentes da nova resposta. |
| Pacotes `/packages`, `/packages/[trackingId]`, `/packages/detail/[packageId]` | Lista logística, rastreio legado, conteúdo, custos, pagamento, frete, reembolsos, upload/download e exportação aplicáveis | Skeleton de linhas ou cartões conforme a superfície. Fallback dentro de detalhes e expansões. Escopo por operação e preservação dos dados financeiros já renderizados. |
| Contas HubBuy `/packages/accounts` | Cadastro, edição, exclusão, recargas, acertos, extrato, rastreabilidade e sincronizações que tenham operação existente | Reservar a estrutura de contas e das tabelas abertas. Pendência por conta. Usar progresso indeterminado para operações que não exponham total ou etapas reais. |
| QC na compra, histórico e superfícies autorizadas | Importação manual, previews assinadas, original, paginação e erro de imagem | Reservar dimensões da imagem e manter a preview quando válida. Um anúncio por região, retry local. Preservar o limite de apresentação na galeria. |
| Histórico `/history`, `/history/[purchaseId]` | Lista, detalhe, consulta de snapshots e exportações existentes | Skeleton de lista e de detalhe com composição própria quando houver espera. Ações de exportação ficam junto do controle. |
| Perfil, grupo e mais `/profile`, `/group`, `/more` | Nome, senha, tema, indicações, grupo, convites, saída e seletor de workspace | Perfil e grupo usam feedback por formulário. Tema e menus locais respondem imediatamente. Preservar foco e bloquear apenas controles dependentes da operação. |
| Shell e sobreposições | Sidebar, ilha mobile, dialogs, drawers, dropdowns, popovers e onboarding | Preservar shell em navegação interna. Manter título, fechamento e foco da sobreposição enquanto o conteúdo assíncrono é carregado. |

Inventário estático de rotas derivado dos arquivos `page.tsx`. As variantes dinâmicas exigem IDs de fixtures para exercitar dados válidos; um retorno de rota inválida não demonstra a espera do detalhe.

## Arquitetura proposta

| Responsabilidade | Composição | Regra |
| --- | --- | --- |
| Inicialização | `AppLoading` e identidade oficial | Só enquanto sessão e contexto bloqueiam a entrada. Fallback com tema resolvido e anúncio único. |
| Página | Skeleton por segmento com primitivas de texto, linha, superfície, avatar, imagem e formulário | Compartilhar a geometria dos componentes reais. Manter os elementos estáticos acima do limite assíncrono. |
| Componente | Primitivas em uma região local com estado de carregamento, sucesso, erro e vazio | Preservar a região e seu tamanho. Skeleton decorativo fora da árvore acessível; anúncio contextual em elemento próprio. |
| Ação | Indicador/slot de pendência em `Button` ou controle equivalente | Garantir dimensões com uma camada de conteúdo reservada. Travar o disparo imediatamente; adiar apenas a exibição transitória e limpar no fim. `aria-busy` local e texto de estado acessível. |
| Processo | Estado contextual e progresso acessível | Contagem determinada somente com numerador e denominador reais. Caso contrário, progresso indeterminado e descrição do trabalho observado. Erro, conclusão e sucesso parcial são estados terminais distintos. |

Evoluir `src/components/ui/loading-state.{tsx,css}` e reutilizar Button, Surface, Sonner, Lucide e os tokens de tema. Criar composições junto das telas e manter o CSS de loading no componente compartilhado sempre que a regra se aplicar a todas elas. Retirar o trio genérico de linhas por rota e os indicadores locais equivalentes gradualmente após migração dos consumidores. Reutilizar a máquina de estados e os limites de concorrência existentes do QC. Sem dependências novas previstas.

Dados de entrada continuam no servidor. React Query mantém cache por chave e recebe cancelamento nas consultas logísticas. Preservar dados atuais durante revalidação da mesma chave; dados do filtro anterior só aparecem durante a transição claramente sinalizada. Consultas manuais precisam rejeitar respostas fora de ordem e de outro workspace usando AbortSignal e identidade/contexto da requisição conforme o contrato. Mutações continuam protegidas por regras de domínio e ganham bloqueio síncrono no ponto de ação quando houver risco de duplicação. Em falhas de rede ambíguas, reconciliar o resultado antes de incentivar repetição de uma escrita.

Usar cores semânticas de borda, superfície e destaque de `theme.css`, a geometria dos módulos e o bootstrap de tema existente. Partir de ~150 ms para o indicador transitório, ~1,4 s para o ciclo de skeleton e ~800 ms para rotação. Centralizar os tempos na camada CSS e medir antes de fixá-los. Limpar timers ao concluir ou desmontar; omitir animações repetitivas sob `prefers-reduced-motion`. A exibição de conteúdo é imediata após disponibilidade.

Referências de catálogo e sites públicos sustentam a direção visual, enquanto a interface autenticada dos produtos externos não foi verificada. O contrato visual é o [Design do Loti](../DESIGN.md), com [mockups](../design/MOCKUPS.md) e a [refatoração de Favoritos](../design/modules/favorites/README.md). A implementação usa as regras de composição estrutural do [Next.js Streaming](https://nextjs.org/learn/dashboard-app/streaming) e do [Skeleton do shadcn/ui](https://ui.shadcn.com/docs/components/base/skeleton). Apple, Carbon, Motion e LottieFiles foram referências para avaliar espera, feedback e custo de animação.

## Implementação e fronteiras com o trabalho paralelo

1. Consolidar primitivas e tokens nos arquivos `loading-state` existentes, com casos de teste para tamanho, semântica e movimento reduzido.
2. Posicionar a fronteira de inicialização em `src/app/(app)/layout.tsx` e validar navegação com shell persistente. Reavaliar `(app)/loading.tsx` quando os fallbacks por segmento entrarem.
3. Integrar Favoritos à versão que o outro agente entregar. Os arquivos de Favoritos, `globals.css`, `theme.css`, `surface.tsx`, `workspace-provider.tsx` e `purchase-screen.tsx` já apresentavam trabalho em andamento. Confirmar a posse de cada arquivo compartilhado antes de editá-lo.
4. Aplicar em Compra atual, Pedidos, Pacotes, HubBuy e Histórico nessa ordem, usando os diretórios dos módulos e as respectivas rotas. A etapa de auditoria não assume que o outro agente está livre desses arquivos.
5. Aplicar em Perfil, Grupo, Autenticação, onboarding e sobreposições. Revisar usos restantes do indicador legado e retirar duplicidades já migradas.
6. Executar QA, registrar matriz final e evidências e atualizar as regras de contribuição em `AGENTS.md`. Não há mudança de schema prevista. Migrações para testes usam apenas a fixture descartável.

Riscos principais: mostrar o shell de outro workspace durante transição, tratar uma lista antiga como resposta ao filtro novo, perder foco ao substituir ações ou fechar dialogs, reintroduzir flashes por fronteiras aninhadas, equiparar um timeout a uma escrita revertida e mesclar arquivos ainda em refatoração.

## Testes e critérios de aceite

- Exercitar acesso direto, navegação rápida e recarga em todas as rotas, com IDs reais de fixture nos detalhes. Verificar sidebar e ilha durante a espera; testar expiração, ativação pendente e indisponibilidade de sessão.
- Simular resposta rápida, moderada, lenta, vazia, parcial, interrupção e erro; testar retry e respostas fora de ordem em filtros e mudanças de contexto. Interceptações apenas em teste.
- Verificar criação, edição, exclusão, importações, exportações, recargas e fluxos QC aplicáveis. Medir tamanho do controle antes e durante pendência, confirmar disparo único e desbloqueio quando permitido. Comparar progresso informado com eventos reais.
- Inspecionar 360×800, 390×844, 430×932, 768×1024, 1366×768 e 1920×1080, nos dois temas. Conferir foco, Escape, leitor de tela, redução de movimento, ausência de overflow e estabilidade entre placeholder e conteúdo.
- Rodar lint, typecheck, testes unitários, integração, Playwright e build. Registrar falhas do baseline com reprodução. Capturar início, espera, resolução, falha e retry representativos e anexar à matriz.
- Aceite exige cobertura real por rota/operação, shell estável, nenhum vazio antes de sucesso, progresso honesto, loading que encerra em falhas recuperáveis e padrões documentados. Cada validação deve constar da matriz com viewport, tema e resultado.

## Matriz da implementação

| Tela | Operação | Loading anterior | Implementação | Desktop/mobile | Status |
| --- | --- | --- | --- | --- | --- |
| Inicialização | Dados do workspace autorizado | Bloqueio do layout antes do fallback | Suspense entre autorização/ativação e dados do workspace | Validação autenticada pendente | Parcial |
| Navegação | Suspensão da rota | Indicador e linhas genéricas | Mensagem discreta no conteúdo, com composição específica em Contas HubBuy | Validação autenticada pendente | Parcial |
| Favoritos | Lista/Cards, coleções e mutações | Estado oriundo do provider e feedback local | Fallback estrutural respeita a preferência de visualização. Integração das ações locais depende do término da edição concorrente | Rota aberta em desktop e mobile | Parcial |
| Compra atual | Produtos, resumo e operações | Dados do provider e feedback por ação | Fallback de produtos e resumo quando há compra. Migração dos controles depende dos arquivos em revisão | Rota aberta em desktop | Parcial |
| Pedidos | Primeira consulta e atualização da lista | Linhas genéricas mesmo com dados anteriores | Skeleton na malha do catálogo e status no contador durante atualização | Validação autenticada pendente | Implementado |
| Pacotes | Primeira consulta, filtros e falha do detalhe | Linhas genéricas e contagem zero antes da resposta | Skeleton de cartões, contadores decorativos até a resposta, status durante revalidação e retry no detalhe | Playwright em desktop, mobile e tablet. Confirmados espera, continuidade do shell, erro, retry e reconexão | Implementado |
| Contas HubBuy | Entrada, saldo, extrato, ordenação e paginação | Loader genérico e descarte do extrato ao reordenar | Composição de conta; cancelamento de leituras superadas, preservação do extrato e retry da página que falhou | Validação autenticada pendente | Parcial |
| Histórico | Lista, detalhe, custos vinculados e início por compra | Fallback genérico e CTA antes do retorno da consulta | Fallbacks de lista e detalhe; região local de espera e erro recuperável; bloqueio por compra | Lista e detalhe acessados com fixture autenticada | Implementado |
| Perfil | Atualizar nome e senha | Troca de texto; dimensões variáveis | Rótulos reservados e estado acessível de pendência | Validação autenticada pendente | Implementado |
| Grupo | Consultar e salvar taxas, emitir convites | Valores padrão editáveis antes da leitura e troca de texto em ações | Consulta localizada com retry; edição disponível após dados válidos; bloqueio síncrono de gravações repetidas | Rota aberta em desktop | Implementado |
| Autenticação | Login, cadastro, reenvio e recuperação | Texto de pendência variável, inclusive genérico | Rótulos com tamanho reservado e trava de nova submissão enquanto a ação está em andamento | Login capturado no Chromium a 1366×768 em tema claro | Parcial |
| QC | Progresso da importação manual | Porcentagem baseada no total estimado antes de conhecer a lista | Progresso nativo determinado com snapshot de fotos; indeterminado durante preparo | Validação no fluxo QC pendente | Parcial |

Os estilos compartilhados de Favoritos e Compra em uso pelo outro agente ficaram fora do lote. O [guia de desenvolvimento](../LOADING_STATES.md) descreve as primitivas adotadas pelo projeto. Nenhuma dependência ou migração de schema foi necessária. A fixture Playwright usa o banco descartável e o correio local de teste existentes.

## Evidência visual

Chromium visitou 28 entradas da aplicação local, incluindo o redirecionamento inicial, as telas principais, as configurações, as telas públicas de autenticação, o erro de convite inválido, as cinco ferramentas e quatro detalhes com IDs válidos da fixture. A captura inicial do fallback de rota registrou o shell preservado e uma área principal sem estrutura. A implementação passou a reutilizar a malha das listas em Pedidos e Pacotes e a disposição de conta em Contas HubBuy.

Pacotes foi observado em 360×800, 390×844, 430×932, 768×1024, 1366×768 e 1920×1080 em ambos os temas. A sidebar ou a ilha permaneceu visível durante a consulta. A falha HTTP 503 apareceu no conteúdo de Pacotes e o retry fez uma segunda chamada, encerrou a espera e exibiu o estado vazio da fixture após uma resposta válida. A primeira inspeção revelou 90 px de overflow a 768 px devido à largura mínima da barra de ferramentas existente. Após ajustar o breakpoint, a medição voltou a zero nos dois temas. A fixture com um pacote real confirmou a preservação do resultado anterior durante a busca e a retomada após reconexão.

O login foi inspecionado nos seis viewports e nos dois temas enquanto o envio estava pendente. A simulação de erro confirmou uma única requisição e reabilitação do botão. As capturas mostram o estado pendente e a recuperação sem usar credenciais ou serviços reais.

As [capturas locais](../../artifacts/visual-qa/loading), o [registro inicial](../../artifacts/visual-qa/loading/playwright-visual-results.json) e a [verificação com dados sintéticos](../../artifacts/visual-qa/loading/playwright-synthetic-routes.json) incluem a falha reproduzida, a resposta após retry e as medições antes e depois no tablet. A compilação fria em Webpack atrapalhou a primeira execução da suíte Playwright. As capturas principais de Pacotes foram refeitas com builds de produção locais. O ensaio tem cobertura de rota e de cenários selecionados. A matriz original ainda exige percorrer todas as operações por tema e viewport.

## Arquivos da entrega

| Grupo | Criação e alteração |
| --- | --- |
| Primitivas | Criados `src/components/ui/loading.tsx` e `loading.css`. A composição existente `loading-state.{tsx,css}` passou a reutilizá-los. |
| Rotas | Alterados `src/app/(app)/layout.tsx` e `loading.tsx`. Criados fallbacks em `favorites`, `purchase`, `orders`, `packages`, `packages/accounts`, `history` e `history/[purchaseId]`, mais a folha de estilos da composição de Favoritos. |
| Compras e logística | Criados `src/components/orders/logistics-loading.tsx` e `src/components/purchase/purchase-loading.tsx`. Alterados `orders-screen.tsx`, `logistics-packages-screen.tsx`, `logistics-package-detail.tsx`, `orders.css` e `history-screen.tsx`. |
| HubBuy e QC | Alterados `hubbuy-accounts-panel.tsx`, `hubbuy-accounts.css`, `qc-components.tsx` e `qc-import-progress.{tsx,css}`. A barra específica do QC foi substituída pela primitiva de progresso. |
| Conta e grupo | Alterados `src/app/login/page.tsx`, `signup-screen.tsx`, `auth-email-screen.tsx`, `group-screen.tsx`, `profile-name-form.tsx` e `profile-password-form.tsx`. |
| Documentação e testes | Atualizado `AGENTS.md`. Criados o guia de loading, esta auditoria, `tests/unit/loading-states.test.ts` e `tests/e2e/loading-states.spec.ts`. |

As composições reaproveitam a geometria das listas operacionais, `Button`, os tokens semânticos, o símbolo de marca usado no shell, as consultas React Query existentes e os estados de transferência QC. Os antigos keyframes de `LoadingState` e a barra visual específica da importação QC foram retirados junto com seus consumidores.

## Validação técnica

- Lint, typecheck e build de produção local concluídos com sucesso.
- Vitest unitário com 319 testes aprovados, incluindo progresso determinado e indeterminado, rótulos pendentes e semântica dos skeletons.
- Playwright focado com quatro regressões aprovadas no build de entrega. O login verificou dimensões estáveis, bloqueio de envio duplicado e recuperação. Pacotes verificou navegação persistente, movimento reduzido, ausência de vazio prematuro, falha e retry em 1366, 768 e 390 px.
- A integração registrou 373 testes aprovados, 14 falhas e 7 ignorados. As falhas incluíram timeouts e `SQLITE_BUSY` em cenários concorrentes de reembolso e exclusão da conta, além de timeout no CLI de senha. Os testes concorrentes desses módulos já tinham histórico de instabilidade neste Windows no [handoff de ativação](../43_PUBLIC_SIGNUP_AND_ACTIVATION_HANDOFF.md).
- A suíte E2E ampla foi interrompida após divergências de contrato fora dos testes de loading. Entre elas, uma chamada de fixture sem o workspace obrigatório e expectativas desatualizadas de texto em Perfil e ENEBINHA. Os relatórios locais das falhas ficam em `artifacts/visual-qa/loading/e2e-final`.

As medições de experiência percebida cobriram dimensões do botão, overflow, continuidade da navegação e preservação da lista. A avaliação global de Core Web Vitals, as interações que dependem dos arquivos concorrentes e o percurso completo de cada modal e de cada operação assíncrona ainda precisam de QA.
