# Preview DEV para Client Agent QA

O workflow `.github/workflows/migrations.yml` usa o mesmo deployment Preview criado pelo job `deploy`. A CLI anexa o SHA, a branch e o ID da execução como metadados; a consulta à API da Vercel exige projeto, URL, estado READY, target não Production e metadados correspondentes antes das migrations. O job `qa_preview`, executado apenas em `dev` e somente após o deployment terminar, valida a proteção e a navegação e publica o artefato `loti-qa-preview-<run-id>-<attempt>` por sete dias. Nenhum secret é incluído no artefato.

O JSON contém `deployUrl`, `deploymentId`, `commitSha`, `branch`, `repository`, `runId` e `runAttempt`. A URL é o deployment imutável, não o alias `dev.useloti.com`. A URL identifica a build, mas o banco DEV e outras integrações podem ser compartilhados entre builds. O workflow existente também aceita execução manual em `dev`; o SHA é sempre o da execução, não necessariamente um merge.

## Obter o contrato no host do QA

Após a conclusão bem-sucedida do workflow, use um host com GitHub CLI autenticado e acesso ao repositório:

```sh
node scripts/qa-preview-fetch.mjs <run-id> <sha-completo-esperado>
```

O adaptador consulta a execução pelo ID e exige repositório de origem, workflow ID `391678999`, nome/caminho exatos, evento `push`, SHA, branch, conclusão e tentativa. Exige um único artefato correspondente ainda válido, confere SHA-256 do ZIP e lê somente a entrada `qa-preview.json`, sem extrair caminhos para disco. Limites: ZIP de 64 KiB e JSON de 16 KiB. Reconsulta a execução antes de imprimir o contrato, recusando mudança de tentativa. Esse comando de leitura não inicia QA. O executor local e o Agendador do Windows estão descritos em [QA local automático](QA_LOCAL_AUTOMATION.md). A CLI e seu token não devem entrar no container. Não use o artefato nem outputs para transportar segredos.

## Autenticação e segurança

O GitHub Environment `Development` contém `VERCEL_AUTOMATION_BYPASS_SECRET`, usado apenas no passo de prova. O projeto Vercel é compartilhado com PROD: por decisão expressa do responsável, um bypass válido pode acessar *todos* os deployments protegidos do projeto. Restrição no GitHub não restringe a validade do token na Vercel. No executor local, o responsável provisiona o bypass em cofre DPAPI da conta Windows executora; ele não é extraído do GitHub Actions. Somente o bootstrap confiável separado usa o bypass e as contas fictícias. O container do agente recebe estado de sessão efêmero, a origem exata permitida e o escopo autorizado, com bloqueio de escritas ao Preview depois do bootstrap. Operação e limites: [QA local automático](QA_LOCAL_AUTOMATION.md).

A prova em `scripts/qa-preview-smoke.mjs` valida o hostname do deployment, confirma a rejeição de acessos sem secret e com secret inválido e envia o bypass válido apenas à origem autorizada, sem seguir redirects com o header. O Chromium usa o cookie em um contexto novo e bloqueia requisições para outras origens. A prova não habilita trace, screenshot, vídeo ou armazenamento de estado; falhas são resumidas sem imprimir detalhes de rede. O login no Loti e o isolamento do agente são verificados pelo executor local.

## Rotação e falhas

Na Vercel, crie outro bypass dedicado e atualize o secret correspondente no environment `Development` por meio do GitHub; substitua também a credencial no mecanismo local do QA. Valide um novo Preview e só então revogue o bypass anterior, sem alterar outros secrets. A Vercel informa que a rotação do secret selecionado como variável de sistema pode exigir novo deployment: confira o impacto antes da revogação.

Se o job falhar, confira proteção habilitada, secret dedicado, formato da URL, metadados do deployment, disponibilidade e seletores da tela de login. Não imprima a credencial, cookies ou respostas completas para diagnosticar. Se o artifact faltar, confira primeiro a conclusão do job e o prazo de retenção. Não use um alias como alternativa ao deployment específico.

## Estado da entrega

Em 3 de dezembro de 2026, após o merge do PR #31 em `dev`, a [execução 47036956739](https://github.com/arantesgabriel/loti/actions/runs/47036956739), tentativa `1`, validou o Preview `dpl_Hm1bC3fD5xA2BgLvLSxoemEEfmka` no commit `1fc5ca3fd0413485a0b3d72de47e9895c49b9ebe`. O workflow confirmou a proteção, aplicou as migrations no banco DEV e validou a navegação, a recarga e os scripts no Chromium. O artefato `loti-qa-preview-47036956739-1` foi vinculado ao mesmo SHA. O job de Production foi ignorado.

O host Windows descobriu e baixou esse artefato, executou uma prova manual e depois uma missão de leitura disparada pelo Agendador, com relatório validado e dez controles de isolamento aprovados. A recomendação de produto continua inconclusiva pela cobertura limitada. A configuração vigente do ambiente, os comandos e as evidências estão em [QA local automático](QA_LOCAL_AUTOMATION.md).
