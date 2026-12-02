# Plano executável de implementação

**Implementação autorizada em 26/11/2026:** “inicie a implementacao do pplano”. Exclusivamente Favoritos, coleções integradas e fronteiras necessárias. Não autoriza commits, deploys, migrações remotas ou mudanças de domínio. A execução e suas evidências estão em [implementation.md](implementation.md).

## Ordem, esforço e risco

Esforço relativo: P = alteração local pequena; M = múltiplos estados/componentes; G = integração e QA mais amplo. Não são estimativas em dias. Os caminhos abaixo são relativos à raiz do repositório.

| ID / etapa | Tarefa específica | Dependência | Esforço / risco | Arquivos envolvidos |
|---|---|---|---|---|
| A1 Foundations | Congelar baseline estável com seis resoluções e dois temas; registrar medidas finais do Card/Lista | Aprovação da proposta | P / baixo | artifacts/visual-qa/favorites; docs deste módulo |
| A2 Foundations | Reunir CSS exclusivo de Favoritos em um arquivo local, sem mudar primitivas; eliminar apenas overrides comprovadamente equivalentes | A1 | M / médio | src/app/globals.css; novo src/components/favorites/favorites.css; favorites-screen.tsx |
| A3 Foundations | Aplicar papéis de fonte: nome 14–16 no compacto/16–17 desktop; secundário 12–13; controle 14/16 mobile; números tabulares; marcador canônico 36/28 | A2 | M / baixo | favorites.css; nenhum ajuste de tema global necessário |
| B1 Componentes | Extrair FavoriteItem com variantes Cards/Lista e FavoriteDetail, mantendo handlers e props do domínio | A2 | M / médio | favorites-screen.tsx; novos favorite-item.tsx e favorite-detail.tsx |
| B2 Componentes | Extrair toolbar local, compor filtros e resumo de critérios; manter selects nativos | B1 | M / médio | favorites-screen.tsx; novo favorites-toolbar.tsx; favorites.css |
| B3 Componentes | Tornar feedback de preferência opt-in silencioso no sucesso, com erro preservado | A1 | P / médio | workspace-provider.tsx (opção compatível com consumidores atuais); favorites-screen.tsx |
| C1 Estrutura | Reorganizar nome/variação, preço, proprietário/plataforma e ações; preservar edição direta; concentrar exclusão no detalhe se aprovada | B1, A3 | M / médio | favorite-item.tsx; favorite-detail.tsx; favorites.css |
| C2 Estrutura | Um seletor de coleção no mobile; rail continua o acesso frequente à pessoa; critérios e contagem antes dos resultados | B2 | M / baixo | favorites-toolbar.tsx; favorites-screen.tsx; favorites.css |
| C3 Estrutura | Vazio contextual para busca/coleção, com recuperação dos critérios; não criar estado de erro como lista vazia | C2 | P / baixo | favorites-screen.tsx; shared.tsx somente se extensão opt-in indispensável |
| D1 Interações | Proteger fechamento dirty com decisão única para Escape/X/backdrop/Cancelar; tratar troca detalhe/editor e retorno de foco | B1 | M / médio | favorite-editor.tsx; collections.tsx; Surface somente com API opt-in se necessário |
| D2 Interações | Separar label, ajuda e erro; IDs estáveis, aria-invalid/aria-describedby, required e foco no primeiro erro | D1 | M / baixo | favorite-editor.tsx; collections.tsx; favorites-toolbar.tsx |
| D3 Interações | Preservar critérios na navegação Favoritos → Compra → retorno; validar contexto e IDs de coleção após troca de workspace | C2 | M / médio | favorites-screen.tsx; integração mínima purchase-screen.tsx/item-editor.tsx somente se necessária e aprovada |
| D4 Interações | Refinar feedback busy/sucesso/erro; manter falha de rede com rascunho; preservar duplicata não bloqueante | D1, B3 | P / médio | editores; WorkspaceProvider se B3 |
| D5 Interações | Animações explícitas e interruptíveis; preservar rail/marcadores de seleção; reduced motion sem deslocamento | C1/C2 | P / baixo | favorites.css; motion global existente sem alteração |
| E1 Responsividade | Ajustar composição desktop 1920/1440/1366, tablet 768 e mobile 390/360; alvos 44px, safe areas, ações alcançáveis | C/D | M / médio | componentes/CSS locais |
| E2 Temas | Conferir contraste de metadados, badges, foco, estados e toasts nos dois temas; corrigir apenas falhas verificadas | E1 | M / médio | CSS local; theme.css/WorkspaceProvider somente se correção de feedback compartilhado for aprovada |
| F1 Validação | Reexecutar matriz original e estados extremos; comparar mesmas fixtures e viewports; testar teclado/foco/erro/dados extensos | E1/E2 | G / médio | testes e scripts diagnósticos de Favoritos; artifacts before/after |
| F2 Regressão | Reexecutar testes de domínio/autorização/snapshots e fumaça dos consumidores de Surface, globals e WorkspaceProvider | F1 | M / médio | tests/integration/favorites.test.ts; personal-workspaces; testes de tema; E2E favoritos |
| F3 Fechamento | lint, typecheck, testes e build sem dev concorrente no mesmo distDir; atualizar cobertura, componentes e handoff | F2 | M / baixo | docs e evidências; sem commit/deploy automático |

Alterações globais não são requisito para redesenhar o módulo. B3, D1/D3 e E2 são os únicos pontos previstos de potencial impacto compartilhado; revisar seus diffs separadamente e testar o comportamento anterior como default. Não extrair um design system novo nem criar abstração genérica de formulário/filtros para outros módulos.

## Critérios objetivos de aceite

| ID | Critério | Prova |
|---|---|---|
| AC-F01 | URL + nome continuam suficientes; preço null, zero e R$ 1.000.000,00 distintos | Browser + serviço atual |
| AC-F02 | Campo inválido preserva valores, tem nome acessível estável, erro associado e foco no primeiro erro | Axe + DOM + teclado/leitor real |
| AC-F03 | Duplicata avisa sem impedir salvar; Ver existente abre o item correto, inclusive alheio | Browser desktop/mobile |
| AC-F04 | Somente dono edita/exclui; outro membro recebe 403; workspace pessoal continua privado | Browser + integração |
| AC-F05 | Lista/Cards persistem por usuário, inclusive reload e nova sessão; tema continua por browser | Browser + testes existentes |
| AC-F06 | Todos/Meus/pessoa, busca e cinco dimensões de filtro mantêm composição correta | Matriz por estado e dados conhecidos |
| AC-F07 | Um seletor de coleção visível no mobile; critérios ativos legíveis e removíveis; contador junto aos resultados | Screenshot + DOM |
| AC-F08 | Abrir produto preserva URL original, target e rel; nenhum dado deriva de scraping | DOM/link + unidade |
| AC-F09 | Comprar cria snapshot com default de titular; edição/exclusão posterior do favorito não o reescreve | Integração + fronteira browser |
| AC-F10 | Na compra mantém estado/link atual; nova ocorrência não é automaticamente mesclada | Browser + serviço existente |
| AC-F11 | Criar/renomear/excluir coleção preserva favoritos e zera collectionId; coleção alheia é somente leitura | Browser e integração |
| AC-F12 | Cancelar descarte preserva todos os campos; salvar não pergunta descarte; Escape/X/backdrop/Cancelar são consistentes | Browser em seis formas de saída |
| AC-F13 | Ação destrutiva sempre confirmada; Cancelar retorna foco ao acionador; item excluído dá destino de foco válido | Teclado desktop/mobile |
| AC-F14 | Nenhum overflow da página nas seis resoluções, dois temas, dois modos e dados extremos | scrollWidth-clientWidth=0 + inspeção |
| AC-F15 | Marcadores Card 36/28, Lista 30/26; aria-hidden; nenhuma imagem de produto | Medida/DOM |
| AC-F16 | Nome/variação ganham largura sem perder preço/dono; botões de manutenção não invadem título | Antes/depois equivalente e aprovação visual |
| AC-F17 | Interações mobile com alvo confortável ≥44px; foco visível e desobstruído; zoom/reflow funcionam | Medidas + teclado + Safari físico pendente |
| AC-F18 | Tema AA nos pares reais; nenhum resultado falseado por animação em curso; reduced motion mantém estado e conteúdo | Axe estável + revisão manual + media emulada |
| AC-F19 | Save desabilita repetição; erro de rede não fecha nem limpa rascunho; não há retry automático de insert incerto | Request hold/abort + assertions |
| AC-F20 | Ajuda mantém elegibilidade, dispensas e marcos de onboarding; deep links não disparam interrupção | Testes de onboarding e smoke da integração |
| AC-F21 | Busca local instantânea não recebe skeleton artificial; preferência não produz toast que cubra CTA; erros continuam anunciados | Browser com request lento/erro |
| AC-F22 | Consumers globais continuam operantes e snapshots/cálculos não mudam | Suites existentes + smoke fora do módulo |

## Protocolo de regressão e limite

Preservar os testes de Favoritos e adicionar somente verificações comportamentais que cubram problemas reais (descarte, critério visível/removível, associação de erro, foco, duplicata, snapshot). Ajustar seletores de testes visuais para anatomia aprovada, sem enfraquecer asserts de permissão ou dados. Não usar snapshot de HTML como substituto da validação visual.

Na validação final, cobrir 0/1/60 registros, nome de 200 caracteres, variação 500, notas 4000, coleção 80, nome de pessoa extenso, null/zero/máximo monetário, owner/outro membro/pessoal, busy, 400/401/403/409/500, offline e retomada. Injetar erros somente no browser local/fixtures autorizadas.

Não estão autorizados: dependências de frontend, migração, mudança de schema/API, alteração de preços/cálculos, thumbnails, seleção em massa, remoção de funcionalidades, implantação ou avanço aos módulos seguintes.

## Decisões abrangidas pela autorização

1. Reorganização de itens e filtros preservando a identidade atual.
2. Concentração de Excluir no detalhe, mantendo Editar direto.
3. Proteção de rascunhos ao fechar os editores.
4. Preservação de contexto ao retornar da Compra, limitada à fronteira.
5. Ajustes opt-in de feedback compartilhado e sua regressão.
6. FAV-10 aplicado parcialmente: ausência de variação discreta; autoria própria preservada para consistência.

A aprovação do plano não equivale a autorização de commit/deploy, nem a aceite visual antecipado. Se a execução revelar necessidade de alterar regra de negócio ou outro módulo além da fronteira descrita, apresentar o delta antes de implementá-lo.
