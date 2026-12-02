# Inventário e árvore de interações

Data: 26/11/2026. Todas as rotas abaixo são existentes. Somente a fronteira com Compra atual pertence a esta fase.

## Rotas, componentes e contratos

| Rota/estado | Componentes | Contrato |
|---|---|---|
| `/favorites` | FavoritesScreen, ContextHelp, Favorites browser, toolbar, Card/List, EmptyState | WorkspaceProvider/ClientData; leitura autorizada no layout |
| `/favorites?collection=<id>` | mesmos + collection-heading | Query filtra coleção; editar somente dono |
| `/favorites?collection=none` | mesmos | Favoritos sem coleção |
| `/favorites?newCollection=1` | CollectionEditor em Surface | Deep link de criação; fechar retira query |
| Detalhe, criação, edição | Surface sheet, FavoriteEditor, ProductCategoryMarker, PlatformBadge, Avatar, OpenProduct | Estado local, sem rota dedicada |
| Confirmações | Confirm → Surface/Dialog | favorite.delete e collection.delete |
| `/purchase?favorite=<id>` | entrada existente de PurchaseScreen/AddItemFlow | Somente handoff, snapshot e retorno avaliados nesta fase |
| Espaço pessoal | mesma rota, um titular em members | Sem workspace_members; acesso owner-only |

Arquivos principais: `src/app/(app)/favorites/page.tsx`, `src/components/favorites/{favorites-screen,favorite-editor,collections}.tsx`, `src/components/layout/app-shell.tsx`, `src/components/ui/{button,surface}.tsx`, `src/components/{shared,workspace-provider}.tsx`, `src/components/onboarding/context-help.tsx`, `src/app/{globals,theme}.css`. Serviços: `src/lib/domain/{services,authorization,validation,urls,money,categories}.ts` e `src/app/api/app/route.ts`.

## Árvore atual

```text
Favoritos [acesso autorizado ao workspace ativo]
├─ Shell (fronteira compartilhada)
│  ├─ Sidebar expandida/recolhida
│  ├─ Coleções pessoais → link de cada coleção + contagem
│  ├─ Nova coleção → ?newCollection=1 → editor
│  ├─ Coleções do grupo [disclosure]
│  │  └─ Grupo por dono → link de cada coleção + contagem
│  ├─ Workspace atual → menu radio → troca
│  │  └─ Editor dirty → confirmar descarte → trocar/cancelar
│  ├─ Aparência → claro/escuro/sistema (estado global existente)
│  └─ Mobile: conta/menu e ilha de navegação
├─ Novo favorito [heading desktop / FAB mobile / vazio / ajuda]
│  └─ FavoriteEditor [sheet desktop; superfície alta mobile]
│     ├─ Link [required; URL nativa; plataforma derivada]
│     │  └─ Duplicata [canonical key conservadora]
│     │     ├─ Ver existente → fecha editor → detalhe do existente
│     │     └─ Salvar mesmo assim → mesma favorite.save (não bloqueante)
│     ├─ Nome [required; 200 caracteres]
│     ├─ Preço de referência [opcional; parseMoney; null ≠ zero]
│     ├─ Mais detalhes [disclosure fechado ao criar, aberto ao editar]
│     │  ├─ Variação/modelo [500]
│     │  ├─ Coleção [somente coleções do titular]
│     │  ├─ QC [não avaliado/aprovado/reprovado]
│     │  └─ Notas [4000]
│     ├─ Salvar → validação local → POST favorite.save
│     │  ├─ Busy → Salvando… + cancelar/submit desabilitados
│     │  ├─ Sucesso → refetch/DTO → fecha → toast
│     │  ├─ Erro de preço → alert local
│     │  └─ Erro de rede/servidor → toast; rascunho preservado
│     └─ X/Escape/backdrop/Cancelar → fecha (risco: dirty sem confirmação)
├─ Ajuda com Favoritos
│  ├─ Elegibilidade proativa [cohort, introdução, marco M1, convite]
│  ├─ Reabrir manualmente → bloco inline
│  ├─ Adicionar favorito → editor real
│  ├─ Iniciar pela Compra atual → /purchase [limite do módulo]
│  ├─ Dispensar esta dica → help.set
│  ├─ Não mostrar mais dicas → help.set all
│  └─ Falha/pending → feedback; não bloquear app
├─ Rail por pessoa [hidden sem favoritos]
│  ├─ Todos → tab all, person vazio
│  ├─ Meus → tab mine, person vazio
│  ├─ Pessoa → person, tab all; tocar novamente desmarca
│  └─ Scroll horizontal → fades; seleção móvel; reduced motion
├─ Busca [nome + variação + notas; normalização de acentos]
│  └─ X → limpar somente busca
├─ Filtros [painel inline; contador no botão]
│  ├─ Pessoa [todos + membros; redefine tab se pessoa escolhida]
│  ├─ Plataforma [HubBuy/Weidian/Taobao/1688/Goofish/Shopee/Shein/Outro]
│  ├─ Coleção [todas/sem coleção/coleções do workspace]
│  ├─ QC [todos/não avaliado/aprovado/reprovado]
│  ├─ Preço [todos/com/sem]
│  └─ Limpar filtros → person/platform/qc/price/collection; busca separada
├─ Lista/Cards [preferência persistida; disabled em busy]
├─ Coleção mobile [select por dono + criar; simultânea ao painel]
├─ Heading de coleção [condicional query válida]
│  ├─ Nome/dono
│  └─ Editar coleção [owner-only]
│     └─ CollectionEditor
│        ├─ Nome [trim; 80; obrigatório]
│        ├─ Cancelar/X/Escape/backdrop
│        ├─ Salvar → collection.save → busy/sucesso/erro
│        └─ Excluir → Confirm [segundo modal]
│           ├─ Cancelar → restaura foco em Excluir coleção
│           └─ Confirmar → collection.delete → favoritos sem coleção
├─ Resultados [ordem recebida do servidor; mais novos primeiro]
│  └─ Cada item (Lista/Cards)
│     ├─ Marcador neutro [decorativo, não é controle]
│     ├─ Nome [button] → detalhe
│     ├─ Preço/variação/proprietário/plataforma
│     ├─ Abrir produto → URL original em nova aba com noopener/noreferrer
│     ├─ Compra → /purchase?favorite=id
│     │  ├─ Sem compra ativa → criar compra → editor do favorito selecionado
│     │  ├─ Com compra ativa → adicionar → snapshot independente
│     │  └─ Já relacionado à ativa → Na compra → /purchase
│     ├─ Editar [owner-only; title/aria-label] → editor aberto nos detalhes
│     └─ Excluir [owner-only] → Confirm
│        ├─ Cancelar
│        └─ Confirmar → delete; snapshot preservado
├─ Detalhe [sheet]
│  ├─ Nome/plataforma/variação/preço
│  ├─ Dono/QC/coleção/notas condicionais
│  ├─ Abrir produto e Compra/Na compra
│  ├─ Editar [owner] → troca detalhe por editor
│  ├─ Excluir [owner] → Confirm sobre detalhe
│  └─ Fechar/Escape/backdrop → retorna foco ao acionador conectado
├─ EmptyState
│  ├─ Workspace sem favorito → ação contextual de criação
│  ├─ Nenhum resultado da busca/filtros → orientação para ajustar critérios
│  └─ Coleção vazia → usa mesmo vazio de resultados
└─ Contagem de resultados no fim [plataforma opcional]
```

Não existem neste módulo: seleção de linhas, seleção múltipla, operações em massa, submenu por item, context menu, combobox customizado, command palette, sorting UI, paginação, upload de imagens, galeria QC ou histórico de preço. Não foram inventadas interações para preencher o inventário.

Tooltips atuais são `title` nativos de nome/edição/exclusão; não há sistema de tooltip Radix de Favoritos. Interações de navegação global foram inspecionadas como dependência, sem auditar ou modificar os outros módulos.

## Permissões e estados

| Contexto | Leitura | Criação | Editar/excluir | Comprar |
|---|---|---|---|---|
| Titular de favorito/coleção no grupo | Sim | Próprios | Próprios | Favorito visível, snapshot |
| Outro membro do mesmo grupo | Sim | Próprios | Negado UI e servidor | Favorito visível, participante padrão = dono |
| Titular do espaço pessoal | Somente seus dados | Sim | Próprios | Contexto pessoal existente, sem membro de grupo |
| Outra pessoa/outro workspace | Acesso não concedido por IDs | Não naquele contexto | Negado | Mistura de contextos proibida |
| Sem sessão | Redirect/login e API 401 | Não | Não | Não |

Detalhes condicionais: notas/coleção/variação/ausência de preço; duplicata própria ou alheia; favorito já na compra; coleção alheia; lista vazia; resultados filtrados vazios; nenhum/muitos produtos; editor dirty, busy, inválido e erro. A cobertura executada de cada ramo está na matriz, e código identificado não equivale a fluxo visto.
