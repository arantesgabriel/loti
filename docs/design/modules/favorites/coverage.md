# Matriz de cobertura de Favoritos

Data: 26/11/2026. **Não há declaração de 100% de cobertura.** Inventário: 80 controles/estados agregados; opções homogêneas de um select são descritas no mesmo ramo. A árvore completa define seus descendentes.

Este documento preserva a cobertura da auditoria anterior. A regressão após a autorização está em [coverage-implementation.csv](coverage-implementation.csv), com os resultados e limites em [implementation.md](implementation.md).

A [matriz CSV completa](../../../../artifacts/visual-qa/favorites/coverage.csv) contém todas as 14 colunas solicitadas: identificador, rota, componente, acionador, pré-condição, estados, descendentes, profundidade, desktop/mobile, evidência, problema e status. Também está disponível no caminho absoluto C:/Fontes/loti/artifacts/visual-qa/favorites/coverage.csv.

| Status | Interações |
|---|---:|
|Auditada visual e funcionalmente|63|
|Auditada parcialmente|10|
|Bloqueada por ausência de dados|3|
|Identificada no código, mas não reproduzida|2|
|Bloqueada por dependência externa|2|

“Auditada visual e funcionalmente” significa que o caminho indicado foi exercitado nos contextos descritos, não em toda combinação possível de dados, engines, permissões e temas. Uma linha pode possuir nota de regressão adicional sem invalidar a prova já executada. “Parcial” e “Código” nunca contam como verificação integral.

## Índice legível

| ID | Componente / acionador | Desktop | Mobile | Status |
|---|---|---|---|---|
|FAV-I01|Lista/Cards · Lista e Cards|F01 / Q03|F01 / Q03|Auditada visual e funcionalmente|
|FAV-I02|Rail · Todos|F02|F02|Auditada visual e funcionalmente|
|FAV-I03|Rail · Meus|F02|F02|Auditada visual e funcionalmente|
|FAV-I04|Rail · Amanda/outro membro|F02|F02|Auditada visual e funcionalmente|
|FAV-I05|Rail · Pessoa já selecionada novamente|B01|B01|Auditada visual e funcionalmente|
|FAV-I06|Rail · Scroll lateral/fades|não necessário|viewport e cliques; sem gesto físico|Auditada parcialmente|
|FAV-I07|Busca · Digitar nome/variação|F03|F03|Auditada visual e funcionalmente|
|FAV-I08|Busca · Digitar notas/acentos|B06|B06|Auditada visual e funcionalmente|
|FAV-I09|Busca · X Limpar busca|F03|F03|Auditada visual e funcionalmente|
|FAV-I10|Busca · Consulta sem correspondência|F03|F03|Auditada visual e funcionalmente|
|FAV-I11|Filtros · Abrir/fechar|F04/Q04|F04/Q04|Auditada visual e funcionalmente|
|FAV-I12|Filtros · Pessoa|B02|B02|Auditada visual e funcionalmente|
|FAV-I13|Filtros · Plataforma HubBuy/Weidian|F04/Q04|F04/Q04|Auditada visual e funcionalmente|
|FAV-I14|Filtros · Outras plataformas|código|código|Bloqueada por ausência de dados|
|FAV-I15|Filtros · QC três estados|B02|B02|Auditada visual e funcionalmente|
|FAV-I16|Filtros · Com/sem preço|F04/Q04|F04/Q04|Auditada visual e funcionalmente|
|FAV-I17|Filtros · Coleção/sem coleção|F04/F05/Q04|F04/F05/Q04|Auditada visual e funcionalmente|
|FAV-I18|Filtros · Limpar filtros|F04/Q04|F04/Q04|Auditada visual e funcionalmente|
|FAV-I19|Coleções · Link próprio na sidebar|B06|B06|Auditada visual e funcionalmente|
|FAV-I20|Coleções · Coleções do grupo summary|F05|não se aplica: select|Auditada visual e funcionalmente|
|FAV-I21|Coleções · Link/select alheio|F05|F05|Auditada visual e funcionalmente|
|FAV-I22|Coleções mobile · Selecionar coleção|filtro equivalente|F05/F14|Auditada visual e funcionalmente|
|FAV-I23|Coleções · Nova coleção link/FAB adjacente|F13|F13|Auditada visual e funcionalmente|
|FAV-I24|CollectionEditor · Nome e salvar|F13|F13|Auditada visual e funcionalmente|
|FAV-I25|CollectionEditor · Nome vazio/limite80|B05|B05|Auditada visual e funcionalmente|
|FAV-I26|CollectionEditor · Editar e renomear|F14|F14|Auditada visual e funcionalmente|
|FAV-I27|CollectionEditor · Excluir|F14|F14|Auditada visual e funcionalmente|
|FAV-I28|Confirm coleção · Cancelar|F14|F14|Auditada visual e funcionalmente|
|FAV-I29|Confirm coleção · Confirmar|F14|F14|Auditada visual e funcionalmente|
|FAV-I30|Item · Nome próprio|F06|F06|Auditada visual e funcionalmente|
|FAV-I31|Item · Nome alheio|F07|F07|Auditada visual e funcionalmente|
|FAV-I32|Item/Detalhe · Abrir produto|href/target/rel conferidos|idem|Auditada parcialmente|
|FAV-I33|Item/Detalhe · Compra sem ativa|S01|layout mobile; fluxo não repetido|Auditada parcialmente|
|FAV-I34|Fronteira Compra · Criar e adicionar selecionado|S02|não repetido|Auditada parcialmente|
|FAV-I35|Item/Detalhe · Na compra|S02 + Q03 DOM|Q03 DOM|Auditada parcialmente|
|FAV-I36|Item · Editar direto|F09|F09|Auditada visual e funcionalmente|
|FAV-I37|Detalhe · Editar favorito|B04|B04|Auditada visual e funcionalmente|
|FAV-I38|Item · Excluir direto|F17|F17|Auditada visual e funcionalmente|
|FAV-I39|Detalhe · Excluir favorito|F06|F06|Auditada visual e funcionalmente|
|FAV-I40|Confirm favorito · Cancelar|F06|F06|Auditada visual e funcionalmente|
|FAV-I41|Confirm favorito · Confirmar exclusão|F17|F17|Auditada visual e funcionalmente|
|FAV-I42|Criação · Novo favorito|F08|F08 FAB|Auditada visual e funcionalmente|
|FAV-I43|Criação · Criar no vazio|S04 viewport compacto|S04|Auditada visual e funcionalmente|
|FAV-I44|FavoriteEditor · Submit vazio|F08|F08|Auditada visual e funcionalmente|
|FAV-I45|FavoriteEditor · URL inválida/esquema proibido|B03|B03|Auditada visual e funcionalmente|
|FAV-I46|FavoriteEditor · Nome até200|F08/Q01 nomes longos|F08/Q01|Auditada parcialmente|
|FAV-I47|FavoriteEditor · Preço inválido|F08|F08|Auditada visual e funcionalmente|
|FAV-I48|FavoriteEditor · Preço null/zero/elevado|F08/Q01|F08/Q01|Auditada visual e funcionalmente|
|FAV-I49|FavoriteEditor · Mais detalhes|F08/F09|F08/F09|Auditada visual e funcionalmente|
|FAV-I50|FavoriteEditor · Variação/Notas|F08 + stress|F08 + stress|Auditada visual e funcionalmente|
|FAV-I51|FavoriteEditor · Coleção própria|B06|B06|Auditada visual e funcionalmente|
|FAV-I52|FavoriteEditor · Avaliação QC|F08|F08|Auditada visual e funcionalmente|
|FAV-I53|FavoriteEditor · URL duplicada|F10|F10|Auditada visual e funcionalmente|
|FAV-I54|Duplicata · Ver existente|F10|F10|Auditada visual e funcionalmente|
|FAV-I55|Duplicata · Salvar mesmo assim|F10|F10|Auditada visual e funcionalmente|
|FAV-I56|FavoriteEditor · Salvar válido|F08/F09|F08/F09|Auditada visual e funcionalmente|
|FAV-I57|FavoriteEditor · Busy|E03|código/mesmo contrato|Auditada parcialmente|
|FAV-I58|FavoriteEditor · Falha de rede|F11|F11|Auditada visual e funcionalmente|
|FAV-I59|FavoriteEditor · Escape dirty|E04|F12|Auditada visual e funcionalmente|
|FAV-I60|FavoriteEditor · X/Cancelar/backdrop dirty|B07|B07|Auditada visual e funcionalmente|
|FAV-I61|Surface · Tab/Enter/Escape|F15|F15|Auditada visual e funcionalmente|
|FAV-I62|Surface · Cancelar edição iniciada pelo detalhe|B04|B04|Auditada visual e funcionalmente|
|FAV-I63|Ajuda · Ajuda com Favoritos|F16|F16|Auditada visual e funcionalmente|
|FAV-I64|Ajuda · Adicionar favorito|F16|F16|Auditada visual e funcionalmente|
|FAV-I65|Ajuda · Dispensar esta dica|F16|F16|Auditada visual e funcionalmente|
|FAV-I66|Ajuda · Não mostrar mais dicas/Iniciar pela compra|B09|B09|Auditada visual e funcionalmente|
|FAV-I67|Ajuda proativa · Condição de novo usuário/M1|sem fixture específica|sem fixture específica|Bloqueada por ausência de dados|
|FAV-I68|Workspace · Troca com editor dirty|código + testes existentes|idem|Identificada no código, mas não reproduzida|
|FAV-I69|Workspace pessoal · Vazio/um favorito privado|integração|S04|Auditada visual e funcionalmente|
|FAV-I70|Permissões · Mutação alheia API|E01|mesmo servidor|Auditada visual e funcionalmente|
|FAV-I71|Preferência · Nova sessão|B11: nova sessão, Lista=true|idem|Auditada parcialmente|
|FAV-I72|Tema · Claro/Escuro|Q03 + axe estável|Q03 + axe estável|Auditada visual e funcionalmente|
|FAV-I73|Motion · Reduced motion|E08|Q06 compacto + código|Auditada visual e funcionalmente|
|FAV-I74|Extremos · 61 produtos e texto/valor extensos|Q01 seis larguras|Q01 seis larguras|Auditada visual e funcionalmente|
|FAV-I75|Carregamento · Suspense inicial|observado inicial sem screenshot específico|código|Auditada parcialmente|
|FAV-I76|Erro inicial · Banco/layout indisponível|código apenas|código apenas|Identificada no código, mas não reproduzida|
|FAV-I77|Erro servidor · 400/401/409/500 e sessão expirada|B08: 400/403/409/500|B08: 400/403/409/500|Auditada parcialmente|
|FAV-I78|Mobile físico · Teclado virtual/Safari/safe area real|não se aplica|não disponível na execução headless|Bloqueada por dependência externa|
|FAV-I79|Acessibilidade assistiva · Leitura com NVDA/VoiceOver|não executado|não executado|Bloqueada por dependência externa|
|FAV-I80|Conteúdo extenso · Pessoa/coleção com nomes máximos|código|código|Bloqueada por ausência de dados|

## Limitações e correções de execução

- `flows-attempt1.json` conserva timeouts causados por seletores exatos de labels que mudam após erro; não são evidência de botão ausente. `flows.json` é a repetição corrigida, 36/36 checkpoints.
- `edges.json` contém a primeira tentativa de handoff esperando modal sem existir compra ativa e uma espera por busca num espaço vazio. Esses asserts do diagnóstico estavam errados. `stable.json` S01/S02/S04 os substitui com a jornada real.
- Scans de contraste de `edges.json` nos drawers ocorreram durante entrada e não sustentam problema de tema. `stable.json` contém 28 scans após estabilizar. O toast é avaliado separadamente no lote final.
- `stable.json` S03 esperava seis registros, mas havia sete por fixture auxiliar; o lote final Q04 usa a contagem real e registra a repetição. O stress S05 parou com toggle disabled durante espera de mutation; o lote Q01 lê a preferência confirmada e mede layout após reload. Não se inferiu falha permanente da aplicação a partir desse timeout isolado.
- Dados extremos foram criados e removidos somente no banco descartável. As medições finais identificam o número efetivo de registros por captura.
- Não foram testados Safari/Firefox, teclado virtual físico, leitor de tela real, nome máximo de pessoa, expiração de sessão/401, fim de sessão e todos os estados de ajuda proativa. Não existe bloqueio de credenciais para a refatoração, mas essas provas continuam pendentes.
- Não foram iniciadas as demais fases do produto. Menus globais e módulo de Compra são dependências/fronteiras, não módulos auditados integralmente.

## Lote adicional

branches.json registra 21 checkpoints adicionais, todos concluídos: dez em desktop, dez em mobile e uma nova sessão desktop (Lista selecionada). Foram verificados toggle de pessoa, filtros de QC, busca normalizada em notas, URL nativa inválida, nome de 200 caracteres no campo, coleção de 80 caracteres salva e selecionada no editor, troca detalhe/editar/cancelar, formas de fechamento, respostas 400/403/409/500 e descendentes da ajuda. O foco retornou ao BODY ao encerrar a edição iniciada pelo detalhe, achado FAV-15. Não se converteu o input de 200 caracteres em prova de persistência desse limite exato.
