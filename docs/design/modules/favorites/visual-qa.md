# Evidências e validação

Data: 26/11/2026. **Este documento preserva o baseline anterior à refatoração.** Evidências posteriores e seus limites estão em [implementation.md](implementation.md).

## Evidência principal

Raiz local: `C:/Fontes/loti/artifacts/visual-qa/favorites/`. Para revisão visual, priorizar os arquivos com prefixo `final-` para a listagem e `stable-` para drawers. Capturas exploratórias anteriores permanecem para rastreabilidade e não devem substituir a medição corrigida.

| Estado | Evidência recomendada |
|---|---|
| Cards desktop, seis favoritos, um Na compra | `before/final-light-cards-1440.png` |
| Lista desktop | `before/final-light-list-1440.png` |
| Cards/Lista mobile | `before/final-light-cards-390.png`; `before/final-light-list-390.png` |
| Compacto | `before/final-light-cards-360.png`; `before/final-light-list-360.png` |
| Tablet escuro | `before/final-dark-cards-768.png` |
| Desktop 1920 e notebook | `before/final-{light,dark}-{cards,list}-{1920,1366}.png` |
| Critérios combinados e painel fechado | `before/final-combined-filters-{1440,390}.png`; `before/final-closed-filters-{1440,390}.png` |
| Duplicação de coleção mobile | `before/filters-390.png` |
| Detalhe próprio estabilizado | `before/stable-{light,dark}-detail-{1440,390}.png` |
| Editor/coleção/confirmação estáveis | `before/stable-{light,dark}-{editor,collection,confirm}-{1440,390}.png` |
| Erro de validação/preço | `before/new-validation-{1440,390}.png`; `before/price-error-{1440,390}.png` |
| Duplicata | `before/duplicate-{1440,390}.png` |
| Erro de rede | `before/network-error-{1440,390}.png` |
| Busy com request retido | `before/edges-busy-1440.png` |
| Pessoal vazio/um favorito | `before/stable-personal-{empty,one}-390.png` |
| Sem compra ativa / entrada na compra | `before/stable-no-active-purchase-1440.png`; `before/stable-add-boundary-1440.png` |
| Muitos registros | `before/final-stress-{cards,list}-{1920,1440,1366,768,390,360}.png` |
| Toast com contraste insuficiente | `before/final-success-toast-1440.png` |
| Reduced motion | `before/final-reduced-motion-1440.png` |

Chaves entre `{}` são famílias de nomes existentes, não um único arquivo literal. Os scripts e JSONs guardam medidas separadas por largura e estado.

## Resultados executados

- **36 checkpoints de jornada passaram**, 18 em 1440 e 18 em 390: `flows.json`. Incluem CRUD de favorito/coleção, duplicata, filtros, permissões de UI, teclado e erro de rede. Não são 36 funcionalidades distintas nem prova de todas as combinações.
- **21 checkpoints adicionais passaram**, dez em cada largura e uma nova sessão desktop: `branches.json`. Completam ramos de pessoa/QC, notas com acentos, coleção de 80 caracteres, edição pelo detalhe, fechamento, quatro erros HTTP e ajuda. O ensaio confirmou FAV-15: retorno de foco ao BODY após detalhe → editar → cancelar.
- **24 medições finais de baseline**: seis resoluções × dois modos × dois temas, seis favoritos sintéticos. Overflow horizontal da página = 0 em todas: `final-qa.json`, Q03.
- **12 medições de stress**: seis resoluções × dois modos, 61 favoritos sintéticos, textos longos, null/zero/R$ 1.000.000,00. Overflow da página = 0: Q01. Isso verifica layout; não mede INP, memória ou performance de produção.
- **28 scans axe estabilizados**: sete estados (Lista, Cards, detalhe, editor, filtros, coleção, confirmação) × desktop/mobile × claro/escuro. 27 sem violação automática reportada; um scan incluiu toast de sucesso com problema de contraste. Não é declaração de conformidade WCAG integral.
- **Toast reproduzido separadamente**: Q05, opacidade 1, contraste 4,25:1. FAV-14 confirmado. Erros de contraste preliminares dos drawers desapareceram com espera pela animação e não viraram achados.
- **Reduced motion**: seleção com transitionDuration 0s e animationName none; conteúdo e filtro mantidos.
- **Permissões reais de API**: operações favorite.save/delete e collection.save/delete alheias retornaram 403; serviços existentes conferidos.
- **Fronteira com compra**: sem ativa pediu criação; criar manteve favorito selecionado; adicionar usou dono como participante padrão; renomear o favorito não alterou o nome do snapshot. Não foram auditadas as demais funções de Compra.
- **Espaço pessoal**: vazio, criação, um registro e exclusão operados como titular; retorno ao grupo confirmado.
- **Console**: zero pageerror nos lotes browser-results/stable/final-qa. Não equivale a um relatório completo de todas as mensagens de console ou tráfego HTTP.
- **Testes existentes**: 26/26 passaram nas três suítes favorites, personal-workspaces e theme-contrast (`test-baseline.txt`). A primeira tentativa no sandbox falhou por arquivos temporários; a execução autorizada fora dessa restrição passou.
- **Lint de escopo**: ESLint em src/components/favorites e context-help passou (`eslint-baseline.txt`).

Typecheck passou (`typecheck-baseline.txt`). Build completo, suite E2E inteira, testes de todos os módulos e migrações remotas não são alegados nesta etapa de documentação. As migrações de preparação foram executadas exclusivamente pelo harness no banco local descartável.

## Leitura visual

No mobile de 390, o primeiro favorito começa aproximadamente em y=440 mesmo com filtros fechados. O título, ajuda, rail, toolbar e seletor de coleção ocupam a área anterior. Isso não constitui falha automaticamente, mas evidencia a importância de eliminar a repetição de coleção e de evitar que a organização seja mais pesada que a tarefa.

O stress mostra grande extensão vertical e manutenção repetida em todos os produtos próprios. A lista ainda funciona, sem overflow; não há evidência suficiente para instalar virtualização ou trocar a lista por tabela avançada. Capturas longas devem ser revisadas por regiões; a miniatura reduzida de uma página de 61 itens não serve para julgar tipografia.

No tablet de 768 a sidebar continua presente e a área útil resulta em uma coluna de Cards. É comportamento existente, sem quebra horizontal comprovada. Uma reorganização da sidebar nesse breakpoint afetaria o shell inteiro e não está embutida neste plano.

## Protocolo da futura comparação

1. Usar fixture final equivalente a seis favoritos, cinco membros, coleções próprias/alheias e uma compra ativa com um snapshot relacionado. Não usar dados reais.
2. Registrar a mesma preferência e tema; aquecer a rota e esperar hidratação, fonts e animações finitas.
3. Capturar os seis pares width/height: 1920×1080, 1440×900, 1366×768, 768×1024, 390×844, 360×800.
4. Comparar conteúdo, hierarquia, largura útil de nome/variação, controles simultâneos, critérios visíveis, quantidade de disclosures e profundidade real. Nenhuma meta artificial de redução de cliques.
5. Capturar overlays no viewport, com animação estabilizada. Full-page de página rolada com elemento fixed pode representar sua posição no documento de forma enganosa; não atribuir isso ao layout real.
6. Repetir todos os caminhos da matriz, incluindo cancelamento/foco, erros e busy. Não converter “Código/Parcial” em verificado sem executar.
7. Completar Safari físico/teclado virtual, leitor real e cenários ainda ausentes antes de declarar aceite total. Nome máximo de pessoa continua ausente; nome de coleção de 80 caracteres foi ensaiado no lote adicional.
8. Somente após implementação, produzir `after/` e registrar diferenças e regressões corrigidas.
