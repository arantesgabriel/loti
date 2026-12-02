# Auditoria de Favoritos

Data: 26/11/2026. Diagnóstico histórico anterior à implementação, sobre aplicação real local, dados sintéticos e código. A refatoração foi autorizada posteriormente; o estado dos achados está em [implementation.md](implementation.md).

## Resumo executivo

O módulo já tem uma arquitetura de tarefa reconhecível: salvar um link, recuperar produtos por pessoa/coleção, consultar detalhes e levar um favorito à compra. Não é um dashboard e não precisa virar um. Geist, superfícies quentes, laranja funcional, Lucide, marcadores neutros, Lista/Cards e ilha mobile formam uma identidade coerente.

A principal oportunidade estrutural é separar **encontrar**, **comparar** e **agir**. Hoje as ferramentas de navegação competem com o conteúdo; dentro do card, plataforma e botões de manutenção consomem a largura do título. No mobile, o painel de filtros repete o seletor de coleção que permanece logo abaixo e pode empurrar o primeiro resultado para a região da navegação fixa.

Não há evidência de accordions recursivos em Favoritos. Há dois disclosures independentes: coleções do grupo na sidebar e Mais detalhes no editor. Há empilhamento modal nas confirmações de exclusão. Trocar todos esses padrões por novos drawers agravaria a navegação. A proposta mantém os disclosures que têm finalidade, reorganiza o formulário e preserva a confirmação destrutiva.

O problema funcional mais claro é a perda de rascunho ao fechar o editor. A proteção já existente para troca de espaço não protege Escape/Cancelar/fechar o próprio formulário. Uma falha de rede, por outro lado, preservou os valores digitados e apresentou feedback.

## Intenção e método

| Decisão | Leitura |
|---|---|
| Superfície | Operação de produtos salvos por um pequeno grupo e pelo titular do espaço pessoal |
| Tarefa primária | Recuperar um produto e decidir abrir seu link ou preparar a compra |
| Direção | Identidade Loti vigente; densidade moderada; movimento discreto; V2/M2/D6 |
| Sistema | Next/React, Button, Radix Surface/Confirm, selects nativos, RHF, Sonner, tokens semânticos |
| Evidência | Código atual, aplicação em localhost:3100, seis resoluções, dois temas, jornadas desktop/mobile |

Fontes preparatórias: AGENTS, PROMPT_ONE_SHOT, docs 00–17, PRODUCT, docs/DESIGN, referências/mockups e plano 40; handoff de onboarding de 06/11 consultado para preservar ajuda e marcos. Foram inventariadas as versões efetivas de package.json. Não foram introduzidas dependências na aplicação.

Os resultados dos scanners são auxiliares. Impeccable detect retornou `[]` para os arquivos de Favoritos; slop-lint apontou concentração de imports de ícones e wrap de heading; copy-lint e noise-scan não apontaram ocorrências. Isso não valida composição ou interação. A orquestração killer-scan teve incompatibilidades de descoberta de ferramentas no Windows; não foi considerada gate integral aprovado. A crítica foi realizada neste contexto, sem dois avaliadores independentes; não se reivindica execução integral de `$impeccable critique`.

## Catálogo de problemas

Todos os problemas abaixo têm módulo Favoritos e estado **aberto / solução proposta / depende de aprovação**. Evidências relativas à raiz `artifacts/visual-qa/favorites/`. Gravidade representa impacto, não gosto visual. Nenhum P0 foi comprovado.

### FAV-01 · Fechamento descarta rascunho

- **P1, funcional/UX, comprovado.** `/favorites`, FavoriteEditor e CollectionEditor; desktop/mobile, editor dirty.
- Evidência: `flows.json` F12 e `edges.json` E04; código `favorite-editor.tsx` onOpenChange/Cancelar e `collections.tsx` onOpenChange.
- Causa: registerWorkspaceDraft protege troca de contexto, mas fechamento local desmonta o formulário diretamente.
- Impacto: perda de links, notas e organização já digitados.
- Proposta: uma única decisão de fechamento para Escape, X, backdrop e Cancelar. Se dirty e sem gravação, confirmar descarte; durante gravação, manter a proteção atual e impedir novas submissões.
- Arquivos: editores de Favoritos; Surface somente se uma extensão opt-in for necessária. Dependência: RHF isDirty e estado inicial de coleção. Risco médio: foco em confirmação aninhada e troca de espaço.
- Aceite: cancelar descarte mantém todos os campos e foco; confirmar limpa o rascunho; salvar não gera confirmação; sem perda em Escape/X/backdrop/Cancelar.

### FAV-02 · Manutenção disputa a largura do produto

- **P2, composição, comprovado; ganho de velocidade é hipótese.** Cards próprios em 1440/390/360.
- Evidências: `before/light-Cards-1440.png`, `before/light-Cards-390.png`; `.favorite-card-heading` e `.favorite-card-tools`.
- Causa: marcador + título/variação + badge/editar/excluir dividem a mesma linha de grid.
- Impacto: um nome curto como Camiseta Uniqlo quebra no desktop; variação perde espaço para ações repetidas em todos os cards próprios.
- Proposta: plataforma na faixa de metadados; edição direta preservada em uma faixa de ações; exclusão no detalhe com confirmação. Título recebe a largura principal.
- Arquivos: favorites-screen.tsx, CSS de Favoritos. Sem dependência nova. Risco médio: preservar edição direta aprovada e equivalência Lista/Cards.
- Aceite: nomes e variações têm mais largura nos mesmos dados; nenhuma capacidade removida; editar continua a um acionamento; excluir segue disponível no detalhe.

### FAV-03 · Coleção aparece duas vezes no mobile com filtros abertos

- **P2, redundância, comprovado.** Painel de filtros e `.mobile-collections` em 390.
- Evidência: `before/filters-390.png`; ambos chamam chooseCollection para a mesma query.
- Causa: composição desktop e controle compacto mobile coexistem no estado aberto.
- Impacto: controles equivalentes consomem espaço e podem sugerir filtros independentes.
- Proposta: manter um seletor de coleção mobile; o painel complementar contém apenas os demais filtros, com indicação do contexto já escolhido.
- Arquivos: favorites-screen.tsx, CSS. Sem dependência. Risco baixo.
- Aceite: um seletor de coleção visível por estado mobile; combinação e limpar filtros continuam corretos.

### FAV-04 · Critérios ativos pouco legíveis com painel fechado

- **P2, organização, comprovado; confusão do usuário é hipótese.** Toolbar/resultado vazio, desktop/mobile.
- Evidência: expressão activeFilters em favorites-screen.tsx; `before/filters-390.png`, `before/empty-search-390.png`.
- Causa: apenas contador no botão; plataforma aparece no rodapé; busca, Meus, pessoa e coleção têm mecanismos diferentes. O resultado total fica após a lista.
- Impacto: é necessário reabrir o painel para conferir QC/preço; a recuperação do vazio depende de lembrar critérios anteriores.
- Proposta: resumo compacto dos critérios com remoção individual e contagem junto ao início dos resultados; limpeza explícita no estado sem correspondência.
- Arquivos: FavoritesScreen e pequeno componente local de resumo. Dependência: modelo único dos filtros locais, sem API nova. Risco médio: definir claramente reset de busca versus filtros versus pessoa.
- Aceite: todos os critérios aplicados podem ser identificados e removidos; busca não some ao limpar somente filtros; Meus/pessoa permanecem coerentes com o rail.

### FAV-05 · Texto de pessoas excessivamente pequeno

- **P2, legibilidade, comprovado.** Rail em 390/360; metadados de pessoa com 9px e contadores 9–10px.
- Evidência: globals.css nos overrides finais de `.favorite-person-copy` e `.favorite-mode`; capturas mobile.
- Causa: redução do card para 96px sem redistribuição da hierarquia tipográfica.
- Impacto: leitura exige esforço; nomes extensos e contagens competem dentro de uma faixa estreita.
- Proposta: aumentar o papel tipográfico secundário e largura de pessoa sem remover scroll; avatar e contador subordinados ao nome.
- Arquivos: CSS de Favoritos. Dependência: rail aprovado e reduced motion. Risco baixo.
- Aceite: nomes continuam acessíveis integralmente; sem overflow da página; rail navegável por teclado; scroll horizontal continua local.

### FAV-06 · Toasts de preferência cobrem a ação principal

- **P2, feedback, comprovado.** Desktop, alternar Lista/Cards.
- Evidência: `before/light-Cards-1440.png`; `flows-attempt1.json` registra interceptação de clique por toast após erro (evidência de execução, não falha de seletor nesse caso).
- Causa: mutate emite toast para mudança já visível; Toaster é compartilhado e fica no topo direito.
- Impacto: interrupção visual repetida, competição com Novo favorito; usuários rápidos podem precisar dispensar feedback para agir.
- Proposta: feedback do toggle por seleção, disabled/loading e anúncio discreto; toast para falha de persistência e operações substantivas. Não reposicionar globalmente o Toaster sem testar consumidores.
- Arquivos: favorites-screen.tsx e possível opção explícita em WorkspaceProvider. Risco médio por compartilhamento.
- Aceite: alternar modo não bloqueia Novo favorito; falhas continuam anunciadas; preferência persiste.

### FAV-07 · Marcador de Cards diverge do contrato

- **P2, consistência, comprovado.** `.favorite-card-heading > .category-marker`.
- Evidência: overrides finais usam 42px desktop/36px compacto; docs/07 especifica 36px desktop/28px mobile.
- Impacto: peso de categoria maior do que o previsto e menos espaço para identificação do produto.
- Proposta: retornar aos tamanhos canônicos, mantendo SVG interno e visual_key.
- Arquivos: CSS de Favoritos. Dependência: biblioteca interna existente. Risco baixo.
- Aceite: medidas computadas 36/28 no Card; Lista mantém 30/26; nenhum thumbnail ou render introduzido.

### FAV-08 · Nome acessível incorpora erros e opções

- **P2, acessibilidade/engenharia, comprovado no DOM/automação; efeito em leitor real não ensaiado.** Formulário e filtros.
- Evidência: `flows-attempt1.json` F04/F08; labels envolvem conteúdo de erro e selects. Seletores foram corrigidos no diagnóstico, sem tratar timeouts como controles ausentes.
- Causa: label envolve input, ajuda e mensagem; erro não tem associação separada via aria-describedby/aria-invalid.
- Impacto: nome do campo pode mudar após validação e incluir informação demais; associação entre erro e campo não é explícita.
- Proposta: IDs estáveis, label dedicado, descrição/erro separados e conectados; required explícito. Manter validação no servidor.
- Arquivos: favorite-editor.tsx, collections.tsx e filtros locais. Sem componente abstrato novo obrigatório. Risco baixo.
- Aceite: nome acessível estável; foco no primeiro erro; aria-invalid e mensagem associada; leitura com NVDA/manual na implementação.

### FAV-09 · Alvos de manutenção abaixo do objetivo de conforto mobile

- **P2, ergonomia, comprovado; não é automaticamente violação WCAG 2.5.8.** Editar/excluir nos Cards compactos.
- Evidência: medidas em browser-results.json; CSS usa 34px em ≤420px.
- Impacto: alvos menores que o objetivo de 44px adotado para o produto.
- Proposta: faixa de ações com área acionável de pelo menos 44px e ícone 16–18px; manter hit area sem inflar símbolo.
- Arquivos: CSS e item local. Sem dependência. Risco baixo.
- Aceite: medidas ≥44px no mobile; espaçamento e alvo não se sobrepõem. Avaliar WCAG AA por sua regra real de 24px/exceções, sem confundi-la com 44px.

### FAV-10 · Placeholders de ausência ocupam hierarquia desnecessária

- **P3, melhoria opcional.** Cards/Lista, `Sem variação`, autoria própria e três expressões para preço ausente.
- Evidência: renderização condicional em favorites-screen.tsx e capturas.
- Impacto: repetição aumenta altura e reduz sinal; preço ausente aparece como Preço não informado no item e Sem preço no detalhe.
- Proposta: unificar a expressão de ausência de preço e remover a linha de variação quando inexistente, preservando alinhamento por grid. Em Meus, não repetir avatar/autoria em cada item se o contexto estiver inequívoco.
- Arquivos: FavoriteItem/Detail propostos e CSS. Risco baixo; é opção visual, não defeito de regra.
- Aceite: null continua diferente de zero; variação completa disponível no detalhe; autoria continua clara em Todos e em coleções do grupo.

### FAV-11 · Retorno da compra perde o contexto de descoberta

- **P2, hipótese sustentada pelo estado local, validar no ensaio de fronteira.** Links `/purchase?favorite=...`.
- Evidência: busca/pessoa/QC/preço usam useState; somente coleção está na URL; compra sem ativa mostra etapa intermediária de criação.
- Impacto provável: ao navegar de volta, o usuário precisa reencontrar o ponto anterior da pesquisa.
- Proposta: preservar critérios na URL ou em estado de retorno restrito a Favoritos. Não introduzir biblioteca apenas para isso. Conservar IDs/contexto autorizados e sem reaproveitar recurso de outro workspace.
- Arquivos: FavoritesScreen; integração mínima com link/fechamento de AddItemFlow se aprovada. Risco médio por fronteira com Compra atual.
- Aceite: voltar da adição restaura busca/filtros/coleção e posição razoável; troca de workspace limpa IDs inválidos; nenhuma mudança no snapshot.

### FAV-12 · CSS de Favoritos acumula versões sobrepostas

- **P2, manutenção, comprovado no código.** globals.css tem definições de Cards/rail em múltiplas regiões e breakpoints sobrepostos.
- Impacto: tamanho final depende de overrides distantes; contribui para divergência do marcador e dificulta revisão de responsividade.
- Proposta: extrair somente regras exclusivas de Favoritos para CSS local com uma sequência clara de breakpoints. Manter primitivas globais intactas.
- Arquivos: globals.css, novo favorites.css importado pelo módulo. Risco médio: cascata compartilhada e seletores `.cards`/`.list`.
- Aceite: aparência aprovada equivalente antes de reorganizar; não remover regras de consumidores de Purchase/History; QA de fumaça fora do módulo para CSS compartilhado.

### FAV-13 · Formulário mobile usa texto de 14px e autofocus

- **P2, risco de plataforma; não reproduzido em Safari físico.** Inputs globais e favorite-editor.tsx.
- Evidência: input computado em globals.css; autofocus no link em todas as larguras. Referência Vercel recomenda 16px mobile para evitar zoom automático iOS.
- Proposta: override local de 16px em inputs mobile e foco inicial contextual sem forçar teclado virtual em abertura exploratória.
- Arquivos: editor e CSS local; não mudar todos os formulários globalmente nesta fase.
- Aceite: colagem rápida continua direta; zoom permanece permitido; ensaio Safari/iOS com teclado real na implementação.

### FAV-14 · Toast de sucesso fica abaixo de AA no tema claro

- **P1, acessibilidade, comprovado após estabilização.** Favoritos, feedback Sonner compartilhado; toast de sucesso no tema claro em 1440×900.
- Evidência: `final-qa.json` Q05, `before/final-success-toast-1440.png`. Texto computado `rgb(0,138,46)` sobre `rgb(236,253,243)`, 13px, opacidade 1; axe mediu **4,25:1**, abaixo de 4,5:1 (WCAG 1.4.3).
- Causa provável: `richColors` do Sonner utiliza seu próprio par de cores, fora dos pares cobertos pelo teste de tokens do Loti.
- Impacto: feedback importante com contraste insuficiente. Os alertas preliminares de contraste durante entrada de drawers foram descartados; não são este problema.
- Proposta: usar os papéis semânticos do Loti no toast ou ajustar o par de sucesso com verificação de todos os estados, sem alterar a posição global por efeito colateral.
- Arquivos: `src/components/workspace-provider.tsx:183`, estilos locais do Toaster e `src/app/theme.css` somente se necessário. Dependência: Sonner existente. Risco médio por consumo em outros módulos.
- Aceite: toast de sucesso com contraste ≥4,5:1 em claro/escuro; falha, warning, foco, botão fechar e anúncios continuam corretos; regressão de consumidores compartilhados.

### FAV-15 · Troca de detalhe por edição perde o retorno de foco

- **P2, navegação por teclado, comprovado.** Nome do favorito → Detalhe → Editar favorito → Cancelar.
- Evidência: `branches.json` B04; após cancelar a edição, `document.activeElement` é BODY. A confirmação aninhada de exclusão, por sua vez, restaurou foco corretamente e não deve ser alterada sem necessidade.
- Causa: Surface registra o botão Editar do detalhe como retorno; a troca desmonta esse acionador. O handler somente foca o target quando ele continua conectado.
- Impacto: o usuário de teclado perde sua posição na lista e precisa reencontrar o favorito.
- Proposta: referência de retorno estável no nome/controle do item, transmitida entre detalhe/editor; após exclusão, próximo item ou heading de resultados como fallback deliberado.
- Arquivos: `src/components/ui/surface.tsx:15`, `src/components/favorites/favorites-screen.tsx:105` e componentes locais propostos. Dependência: returnFocusTo já existente. Risco médio; não alterar o default global sem validar outros consumidores.
- Aceite: encerrar edição iniciada no detalhe retorna ao favorito original; se o item saiu dos resultados, há fallback visível e previsível, sem foco em BODY.

## Localização dos achados

| Achado | Âncora no código inspecionado |
|---|---|
| FAV-01 | favorite-editor.tsx:24 e :35; collections.tsx:12 |
| FAV-02 | favorites-screen.tsx:96; globals.css:6155 |
| FAV-03 | favorites-screen.tsx:85 e :86 |
| FAV-04 | favorites-screen.tsx:30, :84 e :110 |
| FAV-05 | globals.css:6245 |
| FAV-06 | favorites-screen.tsx:84; workspace-provider.tsx:119 e :183 |
| FAV-07 | globals.css:6160 e :6339 |
| FAV-08 | favorite-editor.tsx:25, :26 e :27; favorites-screen.tsx:85 |
| FAV-09 | globals.css:6357 |
| FAV-10 | favorites-screen.tsx:96 e :105 |
| FAV-11 | favorites-screen.tsx:22 e função addLink; purchase-screen.tsx:186 |
| FAV-12 | globals.css:1256 e :6149, com overrides intermediários |
| FAV-13 | favorite-editor.tsx:25; globals.css:552 |
| FAV-14 | workspace-provider.tsx:183; CSS computado do Sonner na evidência Q05 |
| FAV-15 | surface.tsx:15; favorites-screen.tsx:105 |

Âncoras são relativas a `src/components/favorites`, `src/components` ou `src/app`, conforme o nome; confirmar linhas no próximo checkout antes de editar. A evidência renderizada e os seletores identificam o alvo mesmo se linhas mudarem.

## Duplicidades e acessos legítimos

| Ocorrências | Equivalência verificada | Decisão proposta |
|---|---|---|
| Pessoa no rail e no filtro | Ambos alteram person; rail também redefine tab | Manter rail como acesso frequente; remover select duplicado do painel compacto ou apresentar o mesmo estado sem segundo controle |
| Coleção no painel e seletor mobile | Mesmo chooseCollection/query | Consolidar em um controle visível |
| Coleções na sidebar e filtros desktop | Mesma query, mas sidebar orienta navegação e filtro combina critérios | Manter atalho de navegação; não declarar duplicação inútil automaticamente |
| Editar na lista/card e no detalhe | Mesmo FavoriteEditor e favorite.save, owner-only | Preservar edição direta aprovada; detalhe também precisa ser autossuficiente |
| Excluir na lista/card e detalhe | Mesmo Confirm + favorite.delete | Concentrar no detalhe; exige aprovação para remover o atalho da listagem |
| Abrir produto e Compra no item/detalhe | Mesmos URL original e purchaseAction | Manter, são atalhos legítimos no momento de comparação e de conferência |
| Novo favorito no heading, FAB, empty e ajuda | Mesmo editor, mas breakpoints/estados diferentes | Manter entrypoints contextuais; garantir que não disputem a mesma área; empty mobile já oculta seu botão |
| Proprietário e contagem na opção Meus + em cada resultado | Contexto e entidade | Reduzir somente no modo Meus se não houver ambiguidade |
| Informações financeiras | Apenas preço de referência no item/detalhe | Não existe resumo financeiro duplicado; não introduzir totais de favoritos |

## Expansões e profundidade

| Expansão | Conteúdo | Profundidade | Avaliação |
|---|---|---|---|
| Coleções do grupo | Grupos de dono e links | 1 disclosure, sem filho expansível | Adequado para sidebar pequena; manter, dar clareza ao estado selecionado |
| Mais detalhes | Variação, coleção, avaliação QC, notas | Drawer → disclosure | Manter um único disclosure; promover coleção/variação se isso reduzir erro no fluxo frequente |
| Filtros | Cinco selects | 1 painel inline; selects nativos | Excesso é duplicidade/altura, não nesting. Reorganizar desktop/mobile |
| Excluir favorito do detalhe | Confirmação sobre drawer | 2 superfícies | Justificado pela ação destrutiva. Testar foco e leitura; não adicionar terceiro nível |
| Excluir coleção | Confirmação sobre editor | 2 superfícies | Preservar proteção e favoritos; reduzir ruído da superfície pai durante confirmação |
| Ajuda contextual | Bloco inline, CTA, dispensa | 1 nível | Preservar política de elegibilidade e preferências; não transformá-la em onboarding obrigatório |

## Classificação da informação

- **Essencial visível:** nome, variação existente, preço de referência/ausência, ação de abrir/adicionar, identificação de proprietário no grupo.
- **Contextual:** pessoa/coleção filtrada, critérios ativos, indicação Na compra, edição do próprio item.
- **Secundário:** plataforma, avatar e contagens; servem à leitura, sem competir com nome/preço.
- **Sob demanda:** notas completas, avaliação QC, coleção específica e exclusão no detalhe; campos opcionais na criação.
- **Técnico:** canonicalProductKey, IDs, visual_key e revisão não pertencem à UI operacional.
- **Histórico:** nenhum dado de compra deve ser derivado novamente do favorito; snapshots continuam independentes.
- **Redundante comprovado:** segundo seletor de coleção simultaneamente visível no mobile.
- **Potencialmente dispensável:** Sem variação e autoria repetida em Meus; depende de aprovação visual.

## Questões adversariais resolvidas para o plano

O que esta tela precisa permitir em dez segundos? Encontrar um produto e abrir seu link ou preparar a compra. A manutenção de todos os registros não merece o mesmo destaque. A organização deve continuar pessoal mesmo no grupo. Mais opções não justificam novas bibliotecas, painel de métricas ou seleção em massa (fora do escopo aprovado). A ausência de accordions profundos impede atribuir a eles o problema errado. Não há dados de uso para calcular Swiss Knife Index ou afirmar queda de abandono; esses números não foram inventados.

As pendências de execução e os resultados finais de acessibilidade estão em [visual-qa](visual-qa.md) e [cobertura](coverage.md). Eles prevalecem sobre diagnósticos preliminares ou falhas do script.
