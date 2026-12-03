# Preview DEV para Client Agent QA

O workflow `.github/workflows/migrations.yml` reutiliza o deployment Preview criado pelo job `deploy`. Na execução de QA ele recebe URL e ID como outputs entre jobs. A CLI anexa SHA, branch e GitHub Actions Run ID como metadados; antes das migrations, a API da Vercel valida projeto, URL, estado READY, target não Production e metadados correspondentes. O job `qa_preview` executa apenas em `dev`, depois de `deploy`, e publica o artefato `loti-qa-preview-<run-id>-<attempt>` por sete dias. Nenhum secret entra no artefato.

O contrato JSON contém `deployUrl`, `deploymentId`, `commitSha`, `branch`, `repository`, `runId` e `runAttempt`. A URL é imutável e específica ao deployment, não o alias mutável `dev.useloti.com`. O banco DEV e outras integrações ainda podem ser compartilhados entre deployments. Execuções manuais do workflow em `dev` também usam o SHA exato dessa execução.

## Obter o contrato no host do QA

Após a conclusão bem-sucedida do workflow, em um host com GitHub CLI (`gh`) instalado, autenticado e autorizado a ler Actions no repositório:

```sh
node scripts/qa-preview-fetch.mjs <run-id> <sha-completo-esperado>
```

O adaptador consulta a execução pelo ID, confere SHA, branch, workflow, conclusão e tentativa, baixa o artefato correspondente e valida o conteúdo antes de imprimir o JSON. O host local desta implementação não tem `gh`; o adaptador ainda não foi validado nesse host. Este comando não aciona o Client Agent automaticamente. Um executor local futuro deverá receber Run ID e SHA de um evento de conclusão, chamar o adaptador no host e fornecer somente o contrato validado ao sandbox. Não passe a CLI, seu token ou credenciais GitHub para o container, e não use artefatos ou outputs para transportar o secret de bypass.

## Autenticação e segurança

O GitHub Environment `Development` contém `VERCEL_AUTOMATION_BYPASS_SECRET`, usado pelo smoke test. O projeto Vercel é compartilhado com PROD; o responsável aceitou expressamente que o bypass tem validade em todos os deployments protegidos do projeto. A restrição do secret ao environment GitHub Development restringe seu uso no Actions, mas não reduz seu escopo na Vercel. O Client Agent local deverá receber o secret de um cofre ou mecanismo de execução local protegido. Ele não pode ser extraído do GitHub Actions.

`scripts/qa-preview-smoke.mjs` valida o hostname do deployment, comprova que a proteção rejeita acesso sem secret e com secret inválido, envia o bypass válido apenas à origem autorizada sem seguir redirects com o header e usa o cookie no contexto Chromium novo. O navegador bloqueia requisições a outras origens; a prova não cria traces, screenshots, vídeos ou estado persistido, e resume falhas sem imprimir detalhes de rede. A autenticação da Vercel não substitui o login de usuário Loti. O Client Agent, o acionamento local por evento, o provisionamento local do secret e o isolamento de rede do sandbox continuam pendentes.

## Rotação e falhas

Na Vercel, crie outro bypass dedicado e atualize o secret no environment GitHub `Development`; atualize também a credencial no cofre local do QA. Valide o novo secret antes de revogar o anterior, sem alterar outros secrets. A Vercel informa que rotacionar ou excluir o secret selecionado como variável de sistema pode exigir um novo deployment; avalie isso antes da rotação.

Se o job falhar, confira proteção habilitada, secret dedicado, hostname, metadados, disponibilidade e seletor da tela de login. Não imprima a credencial, cookies ou respostas completas. Se o artefato não aparecer, verifique conclusão do job e retenção de sete dias. Não substitua o deployment URL por um alias.

## Validação em 03/12/2026

Após o merge do PR #31 em `dev`, a execução GitHub Actions [47036956739](https://github.com/arantesgabriel/loti/actions/runs/47036956739) terminou com sucesso no commit `1fc5ca3fd0413485a0b3d72de47e9895c49b9ebe`. O job `deploy` criou o deployment Preview `dpl_Hm1bC3fD5xA2BgLvLSxoemEEfmka`, confirmou a proteção habilitada e concluiu migrations e verificação do banco DEV. A promoção de Production foi ignorada.

O job `Validar acesso ao Preview para QA` também passou: acessos sem secret e com secret inválido foram rejeitados; o bypass válido abriu o Loti em Chromium novo; a rota interna, recarga e scripts foram verificados. O workflow gerou o artefato `loti-qa-preview-47036956739-1`, ligado ao mesmo SHA e ainda dentro da retenção. Os logs mantiveram credenciais mascaradas; o smoke test não registra headers nem cookies. Nenhum job de Production rodou nesta execução.

Esta prova cobre o acesso e o contrato do deployment. Ela não executa uma auditoria exploratória do Client Agent local. Seu acionamento automático, entrega local segura do secret e isolamento do sandbox ainda precisam ser implementados antes de afirmar que o agente já consome o artefato sozinho. O bypass de projeto compartilhado continua alcançando deployments protegidos de PROD conforme aceito pelo responsável.
