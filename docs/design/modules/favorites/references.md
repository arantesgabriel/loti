# Recursos, ferramentas e benchmark

Consultas em 26/11/2026. Referências são evidência de padrões, não autorização para trocar a identidade Loti ou importar código sem revisão de licença.

## Fonte principal e procedência

[Catálogo de Design Engineering de Cesaro Eduardo](https://resources.cesaroeduardo.com/) foi acessado diretamente por HTTPS (200, 161.708 caracteres); a busca web inicialmente não conseguiu acessá-lo. Cópia de diagnóstico: `artifacts/visual-qa/favorites/catalog-0.html`. O site Anti Web Slop também respondeu 200 no acesso direto. Links do catálogo foram extraídos sem executar scripts remotos.

Além dos recursos enumerados no pedido, foram investigados [Design Engineer Tools](https://designengineer.tools/), [diretório de design systems design.how](https://design.how/directory/design-systems) e [Elyx](https://elyx.design/). O primeiro reforçou a seleção de fontes oficiais; o diretório ajudou a encontrar sistemas documentados; Elyx estava em beta e não forneceu ferramenta necessária para esta auditoria. Nenhum deles virou dependência.

## Instalação e execução efetivas

| Recurso | Estado verificado | Execução nesta sessão / limitação |
|---|---|---|
| [Anti Web Slop](https://antiwebslop.cesaroeduardo.com/) | Já instalado em C:/Users/Gabriel/.codex/skills/antiwebslop | SKILL e referências lidas; slop-lint executado sobre 3 arquivos. Warning icon-soup e info de wrap não são prova de falha visual |
| [Impeccable](https://github.com/pbakaus/impeccable) | Copiado manualmente do build oficial `.agents/skills/impeccable` para skills global; v4.11.1 | Playbooks audit/layout/typeset/adapt/distill/shape consultados. Context falhou no cache restrito; leitura direta de PRODUCT/DESIGN usada. Detector oficial executado depois com cache isolado, saída `[]`. Não se declara `$critique` dual-agent nem hook ativo |
| [Revenue Centric Design](https://github.com/heliocosta-dev/revenue-centric-design) | Clone oficial na pasta global; Python do Skill Installer indisponível | SKILL e product-strategy-and-features lidos. Aplicados attention hierarchy e disciplina de escopo; nenhum índice de adoção/receita foi calculado |
| [Pocket Design MCP](https://github.com/jasonmello/pocket-design-mcp) | v0.3.1, instalação isolada em artifacts; npm install --ignore-scripts + build | Cliente stdio conectou; 20 tools listadas; list_resources, check_contrast, get_easing e search_components executados, seis chamadas. Não conectado permanentemente ao catálogo de tools da sessão |
| [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) | Repositório oficial e command.md/README disponibilizados localmente | Diretrizes aplicadas manualmente em labels, foco, animação, links, responsividade e zoom. O instalador oficial não oferece alvo Codex específico; não se afirma slash command nativo instalado |
| Visant Killer / UI Craft Loop | Já instaladas | SKILLs lidas; killer-scan com relatório executado, mas orquestração não fechou: tentou npx legado/sem rede e não localizou copy-lint. copy-lint e noise-scan foram executados diretamente. Sem nota integral de gate |
| Playwright | Já presente no projeto; browser no cache do usuário | Chromium headless real, app Next local; foi necessário alinhar o ambiente de rede ao servidor. DOM/screenshot/medidas e requests reais |
| axe | Instalado isoladamente em artifacts/tooling/axe | Scans WCAG 2 A/AA, 2.1 AA e 2.2 AA; releitura estabilizada separada dos falsos positivos durante entrada |

Não houve instalação no package.json/package-lock da aplicação, scripts remotos desconhecidos, credenciais externas ou configuração de MCP persistente. Skills copiadas podem ser descobertas nativamente em uma próxima sessão; seu conteúdo já foi lido diretamente nesta. Versões/SHAs dos clones podem ser conferidos nas pastas tooling e nos repositórios globais.

Contraste calculado pelo Pocket: texto secundário #625b60 em #ffffff = **6,59:1**; texto #1c0113 sobre #f77014 = **6,85:1**. São pares específicos, não certificação do tema inteiro. Easing consultado: easeOutCubic; não exige Motion para uso em CSS. A busca por filter no catálogo local do Pocket retornou zero; a chamada não foi usada como benchmark inexistente.

Os princípios de Revenue Centric Design são de **Richard ([@richardrx](https://x.com/richardrx))**, traduzidos e organizados por heliocosta-dev com permissão. A aplicação aqui é a [hierarquia de atenção](https://x.com/richardrx/status/2039399756452057159), sem importar metas de monetização para o grupo privado do Loti.

## Benchmark orientado aos problemas

| Recurso / URL exata | Padrão e problema | Adequação/adaptação ao Loti | Compatibilidade, acessibilidade, dependência e limite |
|---|---|---|---|
| [Radix Dropdown Menu](https://www.radix-ui.com/primitives/docs/components/dropdown-menu) | Agrupar manutenção sem ocupar cada título | Alternativa se manter exclusão na listagem for exigência; não usar menu de uma opção | Já instalado; teclado/foco oferecidos pela primitiva, labels e posicionamento continuam responsabilidade local; não adotado automaticamente |
| [shadcn Radix Dropdown Menu](https://ui.shadcn.com/docs/components/radix/dropdown-menu) | Item contextual e ação destrutiva separada | Aproveitar estilo do kit vigente, sem trocar por Base UI | Compatível com Radix atual; sem nova lib. URL genérica de shadcn redireciona hoje para Base UI; escolher explicitamente a variante Radix |
| [Radix Dialog](https://www.radix-ui.com/primitives/docs/components/dialog) | Drawer/confirm de exclusão e rascunho | Reutilizar Surface/Confirm; preservar focus trap e retorno | Já instalado. Confirmar stacks e trigger desmontado; não basta confiar na primitiva |
| [Linear Filters](https://linear.app/docs/filters) | Critérios aplicados legíveis na própria vista | Resumo de pessoa/plataforma/coleção/QC/preço, remoção individual | Inspiração de organização, sem copiar operadores complexos, saved views ou branding. Implementável com React atual |
| [Vercel Web Interface Guidelines](https://vercel.com/design/guidelines) | Nome de campo, erro, foco, alvo, estado em URL | IDs estáveis, erro associado, contexto de retorno, mobile sem bloquear zoom | Sem dependência; aplicar recomendações com julgamento. Não adotar sugestão de maximum-scale que conflite com zoom acessível |
| [OriginUI / coss ui](https://coss.com/ui) | Inputs, seleção e superfícies consistentes | Comparação de densidade e agrupamento; não migrar os componentes | OriginUI redireciona a coss, baseada em Base UI. Migração incompatível com objetivo de reutilizar Radix; não instalar |
| [HeroUI](https://heroui.com/) | Estados de controles/coleções | Referência secundária de estado/área acionável | Outra infraestrutura de componentes; não justificada para o Loti. Não adotar pacote/tema |
| [21st](https://21st.dev/) | Catálogo de listas/cards | Considerar anatomia sem grandes imagens e sem efeitos de marketing | Curadoria comunitária; licença e qualidade variam por item. Nenhum componente selecionado para instalação |
| [Motion accessibility](https://motion.dev/docs/react-accessibility) | Reduced motion preservando significado | Seleção e feedback com variante estática; CSS atual basta | Sem nova dependência. Não adicionar transições de layout complexas à busca instantânea |
| [60fps](https://60fps.design/) | Referência de cadência e feedback mobile | Avaliar abertura/resposta, sem copiar telas de iOS para web | Catálogo público consultado; não se reivindica análise de vídeos premium. Não vira dependência |
| [Transitions.dev](https://transitions.dev/) | Referências de trocas de estado | Feedback simples e rápido; evitar bounce de números | Biblioteca/serviços têm opções de acesso distintas; referências públicas bastam. Sem install |
| [RCD: Product Strategy](https://github.com/heliocosta-dev/revenue-centric-design/blob/main/references/product-strategy-and-features.md) | Attention hierarchy e custo de cada controle | Direcionar para encontrar/abrir/comprar antes de manutenção | Aplicação conceitual em produto privado, sem inventar métricas financeiras ou remover funções por opinião |

## Alternativas descartadas e disponibilidade

| Fonte pedida | Consulta / resultado / limite |
|---|---|
| [TuffUI](https://tuffui.com/) | Site atual orientado a chat/agentes; não resolve o problema de favoritos melhor que o kit existente |
| [Libraries.dev](https://libraries.dev/) | Catálogo de bibliotecas/modelos e efeitos; oferta pública inclui elementos decorativos sem utilidade para esta operação. Não instalado |
| [components.design](https://components.design/) | Página estacionada Coming Soon; não havia biblioteca verificável |
| [amicro](https://amicro.dev/) | Consulta web retornou 403; nenhuma microinteração específica foi atribuída a ela |
| [motionin.design](https://motionin.design/) | Seções premium/hero e apresentações imersivas; direção inadequada à operação. Nenhum asset/código copiado |
| [getdesign.md](https://getdesign.md/) | Útil como ideia de documentação; não substituir docs/DESIGN e tokens reais por design de outra marca |
| [Mobbin](https://mobbin.com/) | Catálogo público consultado; não houve login, compra ou acesso a fluxos premium |
| [Uiland](https://uiland.design/) | Catálogo público de telas/flows; partes pedem login. Não utilizado como prova de comportamento implementado |
| [Inspora](https://www.inspora.design/) | Arquivo visual público; inspiração complementar, sem componente adotado |
| [CollectUI](https://collectui.com/) | Curadoria visual acessível; imagens conceituais não comprovam qualidade funcional |
| [Design Systems Brasileiros](https://designsystemsbrasileiros.com/) | Índice de sistemas consultado; não há razão para trocar Loti por outro sistema |
| [Shopify Polaris](https://shopify.dev/docs/api/polaris) | URL antiga de Filters redirecionou para referência atual; não se atribuiu ao conteúdo antigo um componente que não foi lido |

Linear e Radix forneceram o benchmark mais diretamente aplicável. Mercury, Raycast, Pinterest e as galerias não são necessários como autoridade artificial: sem acesso a fluxos comparáveis, não se afirma ter auditado seus produtos.

## Iconografia

Comparação com o sistema Lucide existente:

| Família | Avaliação para Favoritos | Decisão |
|---|---|---|
| Lucide atual | Traço consistente e semântica suficiente para buscar, editar, abrir, comprar e organizar; marca já estabelecida | Manter, alinhar tamanhos/área de toque e posição |
| [Phosphor](https://phosphoricons.com/) | Alternativa com pesos para hierarquia; exigiria normalizar todo o módulo e kit | Sem ganho demonstrado para justificar migração; página depende de JS, catálogo do Pocket confirmou recurso |
| [Hugeicons](https://hugeicons.com/) | Muitas linguagens de traço; mistura stroke/duotone acrescentaria variação | Não adotar; licenças variam entre oferta gratuita e Pro |
| [Feather](https://feathericons.com/) | Traço simples próximo à linguagem vigente, mas menos razão para coexistir com Lucide | Não adicionar segunda família |

O problema observado é a quantidade e posição dos controles, não a falta de uma nova família. A biblioteca SVG de categorias é mantida por contrato do produto e não se confunde com ícones de interface.
