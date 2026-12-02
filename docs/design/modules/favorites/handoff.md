# Handoff e ponto de aprovação

Data: 26/11/2026. **Handoff histórico da auditoria.** O usuário autorizou posteriormente a execução com “inicie a implementacao do pplano”. Ver [implementation.md](implementation.md) para o estado atual; os trechos abaixo registram o ponto anterior à autorização.

## O que foi entregue

Auditoria estrutural/visual/funcional, inventário, árvore, matriz com 80 linhas e 14 colunas em CSV, evidências locais, 15 problemas classificados, duplicidades/expansões, benchmark, proposta desktop/mobile, componentes, iconografia, microinterações, plano A–F, critérios de aceite e limitações.

Cobertura declarada: **63 interações auditadas visual e funcionalmente; 10 parciais; 2 identificadas apenas no código; 3 sem dados específicos e 2 dependentes de ensaio externo.** Não há cobertura integral nem nota de conformidade WCAG. Os caminhos pendentes estão identificados individualmente em coverage.md/coverage.csv.

Achados: **2 P1, 12 P2 e 1 P3; nenhum P0 comprovado.** P1: perda de rascunho ao fechar e contraste do toast de sucesso (4,25:1). FAV-11 é hipótese de usabilidade, FAV-10 é opcional e FAV-13 requer reprodução em Safari físico. FAV-15 foi confirmado no lote adicional: cancelar edição iniciada pelo detalhe retorna foco ao BODY.

## Manter

Identidade Loti, fonte Geist, tokens, Lucide, marcadores SVG, ownership/server guards, URL original e duplicata não bloqueante, Lista/Cards e sua persistência, rail aprovado, coleções dentro de Favoritos, ilha mobile, edição direta, OpenProduct, entrada na compra e snapshots independentes. Ajuda contextual mantém elegibilidade e preferências.

## Reorganizar e consolidar

Liberar o cabeçalho do produto; reunir dono/plataforma; manter ações frequentes e edição direta em faixa própria. Um seletor de coleção no mobile; critérios aplicados e contagem antes dos resultados. Separar labels, descrições e erros; proteger fechamento dirty.

## Substituir, criar e retirar padrões

Substituir sucesso ruidoso de preferência por estado local acessível. Corrigir contraste do feedback compartilhado com teste dos demais consumidores. Criar componentes **locais** FavoriteItem/Detail/Toolbar/ActiveFilterSummary e CSS organizado, sem design system paralelo. Retirar o segundo seletor de coleção simultâneo; propor retirada da exclusão direta da listagem, preservando a operação no detalhe com confirmação. Não retirar disclosures indiscriminadamente e não adicionar menus de uma única ação.

## Decisões para autorização

O plano completo em implementation-plan.md depende de aceite explícito, especialmente: concentração de exclusão no detalhe, proteção de rascunhos, contexto de retorno da compra e ajustes opt-in de feedback compartilhado. Melhorias opcionais de ausência de variação/autoria em Meus podem ficar para depois. As referências são fundamentação, não nova identidade aprovada.

## Riscos

- Alterar Surface, globals ou WorkspaceProvider pode atingir outros módulos: extensão opt-in e regressão obrigatórias.
- Menos controles diretos pode piorar descoberta: preservar Editar, Abrir e Compra; testar acesso à exclusão.
- Guardas de rascunho e confirmação empilhada podem quebrar foco: testar trigger conectado/desmontado e Escape.
- Sincronização de filtros com URL precisa limpar contexto inválido na troca de workspace sem misturar dados.
- Fotos, regras financeiras, domínio/contratos e fases seguintes continuam fora do escopo.

## Ambiente e reprodução

Harness usado: scripts/e2e-server.ts com banco **novo** `file:./data/e2e-refunds-favorites-audit-host-20261126.sqlite`, `.next-favorites-audit` e localhost:3100; correio falso local em 3101. O servidor usa segredo efêmero e contas @loti.test. Não imprimir nem promover cookies/credenciais de fixtures.

O servidor e os processos auxiliares de browser iniciados para o ensaio foram encerrados. Não havia listener em 3100/3101 na conferência final. Typecheck, lint de escopo e 26 testes existentes passaram. Não foi executado build completo da aplicação nesta etapa somente documental.

Scripts de diagnóstico em artifacts/visual-qa/favorites: audit-browser.cjs, flows.cjs, edges.cjs, stable.cjs, final-qa.cjs, branches.cjs e make-coverage.cjs. Eles documentam o ensaio desta sessão e incluem alterações de dados **somente descartáveis**. Não rodar contra produção. Alguns lotes dependem do estado produzido pelo anterior; para uma regressão durável, converter os casos aprovados em Playwright fixtures idempotentes próprias.

`flows-attempt1.json`, `edges.json` e erros de baseline em stable.json são conservados com explicação: expectativas erradas do harness, medidas durante animação e fixture auxiliar não são apresentadas como falhas da aplicação. A evidência final prevalece.

O Next gerou paths de tipos para o distDir de auditoria ao iniciar. Durante a sessão, o HEAD observado passou a incluir `c59ae36` (chore: update generated Next type paths). Não foi executado commit por esta auditoria e não houve tentativa de reverter alterações concorrentes. As modificações preexistentes listadas na preparação foram preservadas; revisar o estado do repositório novamente antes de qualquer implementação.

Arquivos de tooling e PNGs estão em artifacts, ignorado pelo Git vigente; a documentação textual é persistente no diretório deste módulo. Para transportar a auditoria para outro computador, copiar também as evidências desejadas, sem cookies locais nem node_modules dos diagnósticos.

## Próxima sessão

Ler este pacote antes de editar. Se houver aprovação, confirmar o delta autorizado e iniciar A1/A2, preservando os gates de dados e fronteira. Não assumir que a autorização inclui commit, publicação ou fase Compra atual. Sem aprovação, trabalhar somente em documentação/evidências adicionais autorizadas.
