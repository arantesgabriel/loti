# Preview DEV para Client Agent QA

O workflow `.github/workflows/migrations.yml` usa o mesmo deployment Preview criado pelo job `deploy`. A CLI anexa o SHA, a branch e o ID da execução como metadados; a consulta à API da Vercel exige projeto, URL, estado READY, target não Production e metadados correspondentes antes das migrations. O job `qa_preview`, executado apenas em `dev` e somente após o deployment terminar, valida a proteção e a navegação e publica o artefato `loti-qa-preview-<run-id>-<attempt>` por sete dias. Nenhum secret é incluído no artefato.

O JSON contém `deployUrl`, `deploymentId`, `commitSha`, `branch`, `repository`, `runId` e `runAttempt`. A URL é o deployment imutável, não o alias `dev.useloti.com`. A URL identifica a build, mas o banco DEV e outras integrações podem ser compartilhados entre builds. O workflow existente também aceita execução manual em `dev`; o SHA é sempre o da execução, não necessariamente um merge.

## Obter o contrato no host do QA

Após a conclusão bem-sucedida do workflow, use um host com GitHub CLI autenticado e acesso ao repositório:

```sh
node scripts/qa-preview-fetch.mjs <run-id> <sha-completo-esperado>
```

O adaptador consulta a execução pelo ID, confere SHA, branch, workflow, conclusão e tentativa, baixa o artefato correspondente e valida o conteúdo antes de imprimir o JSON. Esse comando é a interface para um futuro executor local, não inicia o Client Agent automaticamente. O executor deverá receber o ID e o SHA do evento de conclusão do workflow, executá-lo no host e fornecer somente o contrato validado ao sandbox. A CLI e seu token não devem entrar no container. Não use o artefato nem outputs para transportar segredos.

## Autenticação e segurança

O GitHub Environment `Development` contém `VERCEL_AUTOMATION_BYPASS_SECRET`, usado apenas no passo de prova. O projeto Vercel é compartilhado com PROD: por decisão expressa do responsável, um bypass válido pode acessar *todos* os deployments protegidos do projeto. Restrição no GitHub não restringe a validade do token na Vercel. O Client Agent deve receber o secret por um cofre ou mecanismo local seguro separado; o secret não pode ser extraído do GitHub Actions. A forma de fornecimento local e o próprio sandbox ainda precisam ser implementados e testados antes de uma auditoria exploratória.

A prova em `scripts/qa-preview-smoke.mjs` valida o hostname do deployment, envia os headers de bypass apenas a essa origem sem seguir redirects, usa o cookie obtido no contexto Chromium novo e bloqueia requisições de navegador para outras origens. A prova não habilita trace, screenshot, vídeo ou armazenamento de estado; falhas são resumidas sem imprimir detalhes de rede. A autenticação do usuário Loti é independente e não é efetuada por esta prova. Um executor futuro precisa impor isolamento de rede real e proteger cookies, relatórios e variáveis do agente; este smoke test não estabelece uma fronteira para o Codex ou para o container.

## Rotação e falhas

Na Vercel, crie outro bypass dedicado e atualize o secret correspondente no environment `Development` por meio do GitHub; substitua também a credencial no mecanismo local do QA. Valide um novo Preview e só então revogue o bypass anterior, sem alterar outros secrets. A Vercel informa que a rotação do secret selecionado como variável de sistema pode exigir novo deployment: confira o impacto antes da revogação.

Se o job falhar, confira proteção habilitada, secret dedicado, formato da URL, metadados do deployment, disponibilidade e seletores da tela de login. Não imprima a credencial, cookies ou respostas completas para diagnosticar. Se o artifact faltar, confira primeiro a conclusão do job e o prazo de retenção. Não use um alias como alternativa ao deployment específico.

## Estado da entrega

O ambiente e o secret foram configurados pelo responsável. As verificações remotas com secret válido e inválido, a navegação real, a proteção e o vínculo com o commit precisam ser confirmados numa execução do workflow alterado após aprovação e merge em `dev`. O Client Agent, seu acionamento local por evento e o provisionamento local seguro ainda não existem nesta integração.
