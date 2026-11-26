# Proposta estrutural e visual

**Proposta aprovada pelo usuário em 26/11/2026 e implementada.** Este documento preserva a intenção anterior à execução; ver [implementation.md](implementation.md) para o resultado. Mantém fonte Geist, tokens atuais, Lucide, categorias funcionais, Lista/Cards, rail Todos/Meus/pessoas e ilha mobile. Não há nova identidade, fotos ou dashboard.

## Estrutura atual e proposta

| Região | Atual | Proposta |
|---|---|---|
| Cabeçalho | Título, frase fixa, Novo favorito, Ajuda abaixo | Título e criação dominantes; Ajuda discreta no mesmo contexto, bloco apenas ao solicitar/elegível |
| Navegação | Rail com contagens gerais; coleções na sidebar/mobile | Preservar rail e navegação integrada; melhorar legibilidade e nomes extensos |
| Busca/filtros | Busca, ícone com contador, toggle; painel de cinco selects | Busca ampla; Filtros com nome/contador; toggle; resumo curto de critérios aplicados |
| Coleção mobile | Select permanente + segundo select no painel | Um único seletor; criação adjacente; painel não repete o campo |
| Contagem | Após toda a lista | Antes do primeiro resultado, junto aos critérios |
| Item | Título disputa linha com plataforma e manutenção | Título/variação livres; metadados juntos; ações em faixa própria |
| Manutenção | Editar/excluir no item e detalhe | Editar direto preservado; exclusão concentrada no detalhe confirmado |
| Preço | Destaque com expressões diferentes de ausência | Numerais tabulares; referência clara; null sempre textual e diferente de R$ 0,00 |
| Detalhe | Blocos espaçados sem rótulos consistentes | Identificação, referência/variação, informações relacionadas, notas, ações; mesma Surface |
| Editor | Três campos + quatro campos no disclosure | Link/nome/valor; coleção e variação posicionadas pela frequência; um disclosure de avaliação/notas; fechamento com proteção dirty |

## Wireframe desktop

```text
SIDEBAR EXISTENTE       FAVORITOS                             [ + Novo favorito ]
Favoritos              [Todos] [Meus] [Amanda] [Bola] [Brunna] [Vinicius]
Compra atual
...                    [ Buscar nome, variação ou notas       ] [Filtros 2] [Lista|Cards]
Minhas coleções         Coleção: Tênis    QC: Aprovado ×    Com preço ×    Limpar filtros
  Presentes            8 favoritos
  Tênis
  Nova coleção         [marcador] Nome com largura principal
Coleções do grupo                  Variação disponível
                                  Dono · Plataforma                  R$ 125,00
                                            [Abrir produto] [+ Compra] [Editar]
                       -------------------------------------------------------
                       Próximo item com a mesma ordem e alinhamento de valores
```

Na grade de Cards, a mesma anatomia ocupa uma superfície por favorito. A plataforma deixa o cabeçalho congestionado. Não é uma tabela de gestão empresarial: manter cards simples e a lista mais densa. A linha deve sustentar comparação sem exibir notas inteiras ou criar uma faixa de chips para cada atributo.

## Wireframe mobile

```text
Loti                                         [tema] [conta]
Favoritos
[Todos] [Meus] [Amanda] ... scroll horizontal existente
[Buscar favoritos                  ] [Filtros] [Lista|Cards]
Coleção
[Todas as coleções                           ] [+]
QC: Aprovado ×    Com preço ×         Limpar filtros
8 favoritos

[marcador] Nome do produto com largura disponível
           Variação, quando houver
Dono · Plataforma                          R$ 125,00
[Abrir produto]                 [+ Compra] [Editar]
-----------------------------------------------------
... conteúdo com espaço final para navegação
                                            [FAB +]
               ILHA MOBILE EXISTENTE
```

O painel mobile de filtros é uma única superfície contextual para critérios menos frequentes, com rolagem própria se necessário. **Alternativa preferida para o primeiro lote:** manter o painel inline, corrigir a duplicidade e observar a altura; só migrar para Surface se o ensaio com 360×800 comprovar ganho. Assim não se troca um painel simples por mais um modal sem necessidade. No desktop, painel compacto inline preserva a comparação imediata.

## Anatomia dos itens

1. Identificação: marcador 36/28 no Card, nome até duas linhas, variação existente. O nome continua botão de detalhe e tem foco visível.
2. Referência: preço principal e ausência explícita; sem subtotal/total de favoritos. Valores não são custos pagos nem preço efetivo da compra.
3. Contexto: dono e plataforma em uma faixa de baixo contraste relativo, respeitando AA. Coleção/QC completos continuam no detalhe, salvo quando forem o filtro ativo.
4. Ações frequentes: Abrir produto e Compra/Na compra continuam diretas; Editar permanece direto para o dono. Remover o atalho Excluir da listagem depende de aprovação específica desta proposta.

Não criar menu de uma única opção apenas para esconder uma lixeira. Alternativa, se a exclusão na listagem for considerada indispensável: manter exclusão em um menu de manutenção junto de Editar; essa opção muda a edição de um para dois acionamentos e contraria a preferência canônica por edição direta. Por isso não é a recomendação.

## Formulário e detalhe

Criação continua por URL e nome, sem forçar preenchimento secundário. Link e plataforma derivada permanecem juntos. Preço é opcional e rotulado como referência. A coleção pode ficar visível fora de Mais detalhes se isso facilitar organização no primeiro salvamento; ao criar a partir de uma coleção, qualquer default proposto deve ser somente coleção própria, explicitamente visível e validado pelo serviço atual. Não assumir coleção alheia nem mudar ownership.

Um único disclosure para avaliação e notas é suficiente. Editar abre os dados existentes sem exigir novas expansões. Feedback de validação deve ficar junto do campo, com nome acessível estável e mensagem associada. Não esconder erro dentro de seção fechada.

Fechamento dirty abre confirmação curta; continuar editando mantém valores e foco. O pedido de descarte não substitui a confirmação destrutiva de exclusão. Não adicionar animação de sucesso antes de fechar ou navegar.

O detalhe organiza nome/plataforma, variação e valor de referência; depois dono, coleção e avaliação em lista de definição; notas preservam quebras e URLs/textos longos. Rodapé mantém abrir/adicionar; manutenção do próprio favorito fica secundária. Drawer desktop e superfície contextual mobile seguem o contrato existente.

## Componentes e decisões

| Componente | Tratamento | Motivo |
|---|---|---|
| Button, Surface, Confirm | Manter; extensão opt-in somente se necessária | Acessibilidade/foco e outros módulos dependem deles |
| ProductCategoryMarker | Manter; corrigir medidas locais | Categoria é funcional, visual_key não muda |
| Rail de pessoas | Refinar | Direção já aprovada; falta legibilidade |
| Favorites toolbar | Reorganizar e extrair localmente | Busca, critérios e resultado formam uma unidade |
| FavoriteItem | Extrair localmente com variantes Lista/Cards | Evitar duas anatomias divergentes sem criar framework genérico |
| FavoriteDetail | Extrair JSX local | Hierarquia e manutenção próprias do detalhe |
| ActiveFilterSummary | Criar localmente | Explicita critério/remover/limpar, ausente hoje |
| FavoriteEditor/CollectionEditor | Refinar | Preservar handlers e regras; melhorar labels/descarte |
| EmptyState compartilhado | Manter | Variar somente conteúdo e ação contextual desta tela |
| Skeleton | Criar apenas para carregamento real identificado | Não mostrar placeholders em busca local instantânea ou adicionar atraso artificial |
| ContextHelp | Manter política, refinar posição se aprovada | Não quebrar onboarding/marcos/preferências |

## Ícones e estados

Manter Lucide: Search, SlidersHorizontal, List/LayoutGrid, Plus, Pencil, ExternalLink, Check, Trash2, Folder e X. Os marcadores SVG internos são a exceção prevista em docs/07. Phosphor/Hugeicons/Feather foram comparados como alternativas; trocar família não resolve a hierarquia e adiciona custo sem ganho demonstrado. Ícones de 16–20px, stroke coerente; alvo mobile de 44px; símbolos decorativos aria-hidden. Seleção tem texto/aria-pressed, não só cor.

Light/dark usam os mesmos papéis semânticos; nenhuma segunda paleta local. Não usar cinza tão fraco que transforme metadado em decoração. Preservar contraste no hover, pressed, disabled e foco.

## Carregamentos e microinterações propostos

| Transição | Comportamento proposto | Reduced motion |
|---|---|---|
| Filtro e toggle | Estado muda imediatamente; loading só na persistência real; sem toast de sucesso repetitivo | Mudança de cor/foco imediata |
| Rail | Preservar seleção móvel aprovada; 150–200ms, sem expandir texto por hover | Posição final estática |
| Abrir Surface | Preservar entrada existente (~180–220ms), sem espera para interagir | Sem deslocamento |
| Salvar | Botão mantém contexto, busy anunciado; impedir duplicação; erro mantém dados | Mesmo feedback textual |
| Excluir | Confirmação e retirada após resposta; foco em destino previsível | Sem colapso animado obrigatório |
| Resultados vazios | Descrever critérios e oferecer recuperação direta | Sem animação |

CSS e Radix existentes bastam. Motion/GSAP não são necessários. Não adicionar shimmer contínuo, bounce em preços ou transição em toda a lista. Não atrasar rede/sucesso para fazer animação parecer suave.
