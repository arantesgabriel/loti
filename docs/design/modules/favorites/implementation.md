# Implementação de Favoritos

Data: 26/11/2026. Autorização do usuário: **“inicie a implementacao do pplano”**. Execução limitada à Fase 01, incluindo coleções e a fronteira de retorno da Compra. A auditoria anterior permanece histórica em audit.md e coverage.md.

Estado no commit: implementação aplicada; a rodada final após a correção do foco inicial desktop foi interrompida. Os resultados abaixo registram os lotes concluídos anteriores; não equivalem à aprovação da última rodada completa de navegador. A conferência final permanece pendente.

## Resultado

Lista e Cards compartilham a mesma anatomia: identificação e variação, preço de referência, proprietário/plataforma e ações. Editar continua direto; Excluir fica no detalhe, com confirmação. O título recebe a largura antes ocupada pelos controles de manutenção. Os marcadores SVG continuam funcionais, sem fotos operacionais.

A contagem aparece antes dos resultados. Busca e filtros compõem a URL, sobrevivem ao reload e aparecem em critérios removíveis. Limpar filtros preserva a busca; o vazio filtrado permite recuperar todos os favoritos. No mobile há um único seletor de coleção, inclusive com o painel aberto. A barra compacta mantém busca, filtros e Lista/Cards na mesma linha.

| Comparação no mesmo conteúdo | Antes | Depois |
|---|---|---|
| Card próprio | Nome, plataforma, editar e excluir na mesma linha | Nome/variação separados dos metadados e da manutenção |
| Coleção com filtros mobile abertos | Dois selects simultâneos | Um select |
| Rail de pessoas | Texto secundário chegava a 9 px | Nome e contagem com 12 px |
| Marcador Card desktop/mobile | 42/36 px no baseline | 36/28 px |
| Fechar formulário alterado | Descartava imediatamente | Confirmação; Cancelar preserva os valores |
| Encerrar edição iniciada no detalhe | Foco chegava ao BODY | Acionador original ou resultados |

As medidas demonstram mudanças de composição e comportamento, sem atribuir redução de tempo de tarefa ou aumento de conversão sem estudo com pessoas.

Favoritos e coleções confirmam o descarte de alterações em Escape, X, backdrop e Cancelar. Cancelar a confirmação mantém o formulário. O fluxo Ver existente também protege o rascunho. Salvar com sucesso fecha diretamente. Falhas mantêm valores; gravação em andamento impede repetição e fechamento. A troca detalhe → editar → cancelar devolve foco ao acionador original; se ele desaparecer após uma edição ou exclusão, o destino é o título dos resultados.

Labels, ajuda e erros foram separados. Campos obrigatórios têm validação e associações acessíveis; o primeiro erro recebe foco. URL aceita somente http/https sem credenciais, como no servidor. No mobile, abrir o editor foca o título e os campos usam 16 px, reduzindo a chance de abertura e zoom involuntários do teclado. A confirmação em Safari físico continua pendente.

Favoritos → Compra carrega somente o contexto permitido de filtros e a âncora do item. A Compra oferece Voltar aos favoritos e preserva esse contexto ao fechar a inclusão. O caminho de retorno rejeita destinos externos e rotas arbitrárias. Regras financeiras, serviços, schema e autorização não foram alterados.

## Execução do plano

| Etapa | Entrega |
|---|---|
| A · Foundations | Baseline preservado; CSS local consolidado; fontes secundárias de 12 px; números tabulares; marcadores Card 36/28 e Lista 30/26 |
| B · Componentes | FavoriteItem, FavoriteDetail, FavoritesToolbar, ActiveFilterSummary e useDraftClose locais; preferência silenciosa no sucesso |
| C · Estrutura | Nome livre de manutenção; metadados juntos; exclusão no detalhe; coleção mobile única; critérios e contagem antes dos produtos |
| D · Interações | Proteção de rascunho; foco estável; labels/erros; retorno da Compra; falha de rede e busy preservados; movimento reduzido |
| E · Responsividade/temas | Seis larguras, dois temas, dois modos; controles de ação e títulos com alvo de 44 px; contraste real dos toasts |
| F · Validação | Testes de domínio, E2E, jornadas originais, estados extremos, axe, screenshots e build local; limitações abaixo |

## Estado dos achados

“Corrigido” significa verificado no escopo local descrito, sem declarar conformidade integral ou ganho de produtividade medido.

| Achado | Estado após implementação |
|---|---|
| FAV-01 · Rascunho | Corrigido: descarte explícito e rascunho preservado ao cancelar |
| FAV-02 · Cabeçalho do item | Corrigido: plataforma/metadados e manutenção fora da linha do nome |
| FAV-03 · Coleção duplicada | Corrigido: um seletor visível por viewport |
| FAV-04 · Critérios ocultos | Corrigido: critérios removíveis e URL persistente |
| FAV-05 · Texto de pessoas | Corrigido: 12 px, incluindo contagem singular |
| FAV-06 · Toast de preferência | Corrigido: sucesso silencioso opt-in; erro mantido |
| FAV-07 · Marcador divergente | Corrigido: tamanhos canônicos medidos |
| FAV-08 · Nome acessível | Corrigido: labels estáveis, descrição e erro associados separadamente |
| FAV-09 · Alvos pequenos | Corrigido: ações e título com alvo mínimo de 44 px |
| FAV-10 · Ausências/autoria | Parcial e opcional: ausência de variação não compete visualmente nos itens; autoria própria mantida para consistência entre filtros |
| FAV-11 · Retorno da Compra | Implementado e verificado: busca/pessoa preservadas e link explícito; ganho de usabilidade ainda não medido com pessoas |
| FAV-12 · CSS sobreposto | Corrigido: regras locais em favorites.css; removidas 174 entradas de seletores exclusivos no CSS global, preservando seletores compartilhados |
| FAV-13 · Mobile autofocus/14 px | Alteração implementada e emulada; teclado e zoom em Safari físico pendentes |
| FAV-14 · Sucesso abaixo de AA | Corrigido: Sonner usa os tokens semânticos nos dois temas; scan estável do toast sem violação |
| FAV-15 · Foco no BODY | Corrigido: acionador original ou fallback conectado nos resultados |

## Componentes e limites compartilhados

| Arquivo | Responsabilidade |
|---|---|
| src/components/favorites/favorites-screen.tsx | Orquestração, critérios válidos no workspace, resultados, rail e destinos de foco |
| favorite-item.tsx | Anatomia única de Lista/Cards e ação de Compra |
| favorite-detail.tsx | Informações completas e manutenção do item |
| favorites-toolbar.tsx | Busca, filtros nativos, coleções mobile e critérios removíveis |
| favorite-editor.tsx / collections.tsx | Formulários, validação, gravação e proteção local |
| use-draft-close.tsx | Decisão de descarte compartilhada apenas pelos editores deste módulo |
| favorite-navigation.ts | Construção e validação do contexto permitido de retorno |
| favorites.css | Composição, breakpoints, tipografia e estados do módulo |

Os nomes sem diretório nesta tabela pertencem a src/components/favorites. Não foi criado um design system paralelo.

Alterações compartilhadas previstas no plano: Surface recebe mobileFocusHeading com default false; nesse modo opt-in, mobile foca o título e desktop o primeiro campo. WorkspaceProvider aceita mensagem null para silenciar apenas o sucesso solicitado; theme.css aplica tokens já existentes também ao Sonner claro; PurchaseScreen recebe somente o link/contexto de retorno. Os defaults dos demais consumidores continuam disponíveis. globals.css perdeu apenas regras exclusivas ou partes exclusivas de seletores agrupados de Favoritos.

## Verificação executada

Evidências em `artifacts/visual-qa/favorites/`, ignorado pelo Git vigente. Bancos e correio foram exclusivamente locais e descartáveis, com build isolado do servidor de desenvolvimento existente.

| Verificação | Resultado / evidência |
|---|---|
| Lint | npm run lint; implementation-lint-final.txt |
| TypeScript | npm run typecheck; implementation-typecheck-final.txt |
| Unidade/integração completas | 114 arquivos passaram, 1 ignorado; 703 testes passaram, 7 ignorados; implementation-tests-serial.txt |
| Navegação de retorno | 9 testes de unidade, incluindo caminho externo, allowlist e âncora; favorite-navigation.test.ts |
| E2E Favoritos | 14 testes passaram; implementation-e2e-final.txt / implementation-e2e.json |
| Fumaça compartilhada | 4 testes passaram: tema inicial, storage bloqueado, tema entre abas com rascunho, item com divisão igual/percentual/fixa; implementation-shared-smoke.json |
| Jornadas da auditoria | 36 checkpoints passaram em 1440/390; implementation-flows.json |
| Ramos adicionais | 21 checkpoints passaram; filtros, texto normalizado, limites de campos, coleção, ajuda, HTTP 400/403/409/500, fechamento e nova sessão; implementation-branches.json |
| Estados de fronteira | 5 checkpoints passaram: busy, toast, reduced motion, snapshot/titular e espaço pessoal; implementation-edges.json |
| Axe | 28 estados estáveis sem violações reportadas; implementation-qa.json. Incomplete preservado no JSON para inspeção manual |
| Toast | Dois temas sem violação de contraste no scan específico; claro rgb(36,100,73) sobre rgb(234,244,237), escuro rgb(148,214,175) sobre rgb(35,55,44) |
| Stress | 61 produtos, nome extenso, variação de 500 caracteres, notas de 4000, preço null/zero/elevado; 12 layouts de stress e 24 de baseline sem overflow; implementation-stress.json |
| Build | npm run build em distDir isolado; implementation-build-acceptance.txt |

Comando da suíte de domínio: `npm test -- --maxWorkers=2 --testTimeout=30000 --hookTimeout=30000`. O paralelismo padrão sobrecarregou o ambiente e gerou timeouts; a repetição com dois workers passou. A suíte E2E completa de todos os módulos não foi executada.

Nos testes de navegador foram corrigidas esperas de carregamento e um seletor antigo da aba Ações da conta. O teste de alinhamento passou a respeitar o mínimo de 44 px no título, mantendo a verificação de duas linhas e alinhamento das demais áreas. A regressão responsiva acompanha a anatomia compartilhada dos dois modos e o número de ações conforme a autoria. Uma repetição sem reset encontrou a fixture criada pelo próprio lote anterior e foi interrompida; o resultado final usa banco novo. Essas tentativas não são apresentadas como falhas funcionais. O servidor dev usa outro distDir; caminhos temporários gerados pelo Next não integram a entrega.

O slop-lint local reportou zero erros, cinco avisos e três informações. Avisos revisados: três correspondências falsas de dot-grid no fade funcional do rail; raio de 14 px já presente no Card original; 50% no FAB circular já aprovado. As três colunas são modos operacionais de produtos/filtros, e Favoritos é um título de uma palavra. Não há grid decorativo, superfície editorial nova ou mudança de identidade. A crítica foi feita nesta sessão, sem alegar avaliadores independentes.

## Evidência visual final

As famílias de arquivos `after/verified-light-cards-{largura}.png`, `verified-light-list-{largura}.png` e equivalentes dark usam seis favoritos e o Nike já na compra, como o baseline final. Larguras: 1920, 1440, 1366, 768, 390 e 360. As capturas com Cards/Lista em maiúscula pertencem ao lote axe anterior; para comparação equivalente priorizar os nomes minúsculos do lote final de stress/baseline.

- Antes: `before/final-light-cards-1440.png`; depois: `after/verified-light-cards-1440.png`.
- Antes mobile: `before/final-light-cards-390.png`; depois: `after/verified-light-cards-390.png`.
- Drawers e filtros: `after/verified-{light,dark}-{detail,editor,collection,confirm,filters}-{1440,390}.png`.
- Extremos: `after/verified-stress-{cards,list}-{1920,1440,1366,768,390,360}.png`.
- Erros e duplicata: `after/{network-error,price-error,duplicate}-{1440,390}.png`.
- Busy, toast, movimento reduzido e pessoal: `after/verified-*.png`, identificados em implementation-edges.json.

## Cobertura e continuidade

A [matriz de regressão](coverage-implementation.csv) preserva as 80 linhas originais e acrescenta status/evidência pós-implementação. Remoção aprovada de Excluir direto é registrada como substituição, não como falha ou controle ainda presente. Não existe declaração de cobertura integral.

Resultado da matriz: 63 linhas revalidadas no escopo indicado, 10 parciais, 2 com fixture específica pendente, 2 com prova apenas em código/integração e browser pendente, 2 dependentes de ensaio externo e 1 substituída conforme o plano. As provas desktop e mobile variam por linha; o CSV conserva os limites individuais.

Continuam pendentes: Safari/teclado virtual/safe areas em aparelho real; NVDA/VoiceOver; todos os ramos de ajuda proativa; nome máximo de pessoa; plataforma sem fixture específica; falha de carregamento inicial/banco indisponível; expiração real de sessão e todas as combinações de navegador, dados e permissão. Coleção com 80 caracteres foi exercitada, sem estender essa prova ao nome de pessoa. Axe e Chromium headless não substituem esses ensaios.

O FAB e a ilha mobile aprovados permanecem sobre o conteúdo durante a rolagem. Em alturas curtas, como 320×800 e 360×800, parte de um rodapé pode passar por trás do FAB; é necessário rolar para expor esse trecho. Os scans de geometria verificam tamanho e overflow, sem provar ausência de sobreposição em todas as posições de rolagem. Esse limite do padrão flutuante deve entrar no ensaio físico de alcance/foco; não é apresentado como aceite integral de AC-F17.

Os testes de autorização, privacidade, snapshots e regras financeiras passaram na suíte de domínio. Não houve migração remota, configuração de secrets, commit ou deploy. As demais fases continuam fora desta execução.
