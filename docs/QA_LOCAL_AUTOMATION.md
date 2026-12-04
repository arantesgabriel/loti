# Client Agent QA local após Preview DEV

## Aprovação contínua do ambiente DEV — ajuste de 3 de dezembro de 2026

Por orientação explícita do responsável, todos os merges em `dev` usam o ambiente DEV isolado da Vercel. A aprovação agora vale para esse ambiente continuamente: `D:\Gabriel\ClientAgentQA-state\dev-environment-approval.json` (schema 2). Não exige novo atestado por SHA, deployment ou execução e não expira em 24 horas. A tarefa ativa usa esse arquivo. Os atestados schema 1 e sua validade mencionados no histórico abaixo pertencem à prova inicial e continuam legíveis apenas por compatibilidade.

Fluxo vigente: merge em dev → CI/CD bem-sucedido → artefato validado → polling local → bootstrap e login pela UI → smoke de leitura → relatório. Cada execução ainda exige repositório/workflow/branch/evento corretos, SHA, tentativa, artefato íntegro e URL imutável permitida. Origem, login e estado efêmero são verificados novamente por sessão; os flags da build manual não são copiados. A configuração de isolamento só precisa ser revista se o responsável mudar o ambiente ou suas integrações. Para revogar a aprovação, defina `enabled: false`; isso bloqueia antes do bootstrap.

Validação do ajuste: 43 checks do host passaram, incluindo novo SHA/deployment com a mesma aprovação, recusa de main/produção/outro workflow e aprovação revogada. Diagnóstico real passou sem iniciar ou duplicar QA, e a tarefa foi reabilitada (Ready).

Esta integração consulta o GitHub no host Windows. O GitHub não alcança a máquina local, e o sandbox não recebe o repositório Loti nem credenciais administrativas. O executor fica em `D:\Gabriel\ClientAgentQA\qa-poll.ps1`; a operação e os testes desse executor pertencem ao workspace de QA.

## Identidade e escopo

Origem aceita: `arantesgabriel/loti`, workflow ID `391678999`, caminho `.github/workflows/migrations.yml`, nome `Loti - CI/CD`, branch `dev`, evento `push`, execução concluída com sucesso. Push não é tratado como prova de merge. A primeira inicialização estabelece um marco sem processar o histórico; selecionar uma execução antiga exige `-SelectRunId` explícito.

O primeiro escopo automático é smoke de leitura na conta fictícia, limitado ao espaço pessoal. O contrato CI comprova a associação entre execução, SHA e deployment e o smoke de acesso. Ele não comprova login no Loti nem o isolamento efetivo de integrações. O atestado local separado deve corresponder ao deployment exato; os flags `verified` de `projects/loti/config.json` não são transportados. A declaração do responsável foi registrada em `D:\Gabriel\ClientAgentQA-state\47036956739-1-attestation.json`, com validade de 24 horas. Use esse caminho em `-AttestationFile` durante a prova. Uma nova identidade ou configuração exige nova evidência; o executor bloqueia sem ela.

## Provisionamento local

O provisionador funciona no Windows PowerShell 5.1 e no PowerShell 7. Execute na conta `GABRIEL-PC\Gabriel`:

```powershell
& 'D:\Gabriel\ClientAgentQA\qa-vault.ps1' -Kind GitHub
& 'D:\Gabriel\ClientAgentQA\qa-vault.ps1' -Kind Bypass
```

O primeiro prompt recebe um fine-grained personal access token do GitHub, limitado ao repositório `arantesgabriel/loti`, com `Actions: read` e a permissão Metadata de leitura incluída pelo GitHub. O segundo recebe o bypass Vercel autorizado. Digite os valores somente nos prompts seguros locais. Arquivos DPAPI ficam em `D:\Gabriel\ClientAgentQA-private`; o executor confiável abre os valores apenas para suas requisições e bootstrap, sem entregá-los ao agente. A senha das contas fictícias continua no arquivo legado privado `loti-qa-accounts.json`, montado somente no bootstrap separado do caminho automático.

O polling usa PowerShell 7. O plano do agendador informa o executável absoluto disponível nesta máquina. `-Mode Diagnose -SelectRunId 47036956739` seleciona o run existente para a primeira prova e não inicia QA. Depois do provisionamento, o diagnóstico deve baixar e conferir o artefato antes do lançamento manual com o mesmo contexto imutável.

## Agendador do Windows

A tarefa executa sem abrir terminal: o host gráfico `wscript.exe` chama `scripts/qa-hidden-launch.vbs`, que inicia o PowerShell com janela oculta, aguarda o término e retorna seu código de saída ao Agendador. O comando `-Action Hide` atualiza uma tarefa existente preservando os argumentos, usuário, gatilhos e diretório de trabalho; novas instalações já usam esse launcher. `-Action Inspect` informa `windowless: true`. O teste sintético confirmou console invisível, argumentos Unicode preservados e propagação do código de saída do processo filho, sem iniciar uma auditoria.

`scripts/qa-local-task.ps1 -Action Plan` mostra os caminhos e a configuração sem instalar ou iniciar QA. Esse script requer PowerShell 7; o provisionador do cofre também aceita Windows PowerShell 5.1. O executável usado pela tarefa nesta máquina é `C:\Users\Gabriel\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe`. Use a conta Windows que tem acesso ao Docker Desktop, ao cofre DPAPI e à sessão dedicada do Codex; a conta temporária do sandbox Codex não serve para provisionar ou agendar.

Após provar manualmente o novo comando e validar seu relatório, registre `manual-proof.json` no diretório de estado externo. Campos obrigatórios: `schema: 1`, `functionalAudit: true`, `reportValidated: true`, `reportPath`, `contextPath`, `commitSha` e `deployUrl`. Esses campos precisam apontar para evidência real. O instalador lê `execution.json`, cruza a identidade e executa o validador existente antes de registrar a tarefa.

```powershell
& 'C:\Fontes\loti\scripts\qa-local-task.ps1' -Action Plan
& 'C:\Fontes\loti\scripts\qa-local-task.ps1' -Action Install -AttestationFile 'D:\Gabriel\ClientAgentQA-state\47036956739-1-attestation.json'
& 'C:\Fontes\loti\scripts\qa-local-task.ps1' -Action Inspect
& 'C:\Fontes\loti\scripts\qa-local-task.ps1' -Action Start
& 'C:\Fontes\loti\scripts\qa-local-task.ps1' -Action Disable
& 'C:\Fontes\loti\scripts\qa-local-task.ps1' -Action Enable
```

A tarefa usa caminhos absolutos, diretório de trabalho do QA, PowerShell sem TTY, usuário interativo, execução no logon e polling a cada cinco minutos. `IgnoreNew` impede sobreposição de instâncias do agendador; o lock compartilhado do launcher também deve impedir concorrência com auditoria manual. Desabilitar impede disparos futuros e preserva o fluxo manual; uma auditoria já iniciada deve terminar com registro, evitando interrupção ambígua e repetição de possíveis efeitos.

Após reboot, faça login na mesma conta e aguarde Docker Desktop ficar operacional. A sessão dedicada do Codex pode exigir novo login. Ausência do Docker, expiração da sessão e indisponibilidade de rede são pendências recuperáveis; retenção de artefato expirada deve permanecer um bloqueio visível. Não se cria runner GitHub, porta de entrada ou promoção de release.

## Evidência inicial — 3 de dezembro de 2026

- Consulta REST no próprio host: HEAD remoto de `dev` é `1fc5ca3fd0413485a0b3d72de47e9895c49b9ebe`; execução mais recente compatível `47036956739`, tentativa `1`, evento `push`, workflow `391678999`, conclusão `success`.
- Artefato `15686159201`, `loti-qa-preview-47036956739-1`, não expirado; validade informada pelo GitHub até `2026-12-10T04:46:41Z`.
- ZIP lido pelo conector autenticado: somente `qa-preview.json`, deployment `dpl_Hm1bC3fD5xA2BgLvLSxoemEEfmka`, origem `https://loti-6x6a109hx-arantesgabriels-projects.vercel.app` e mesmo SHA/run/tentativa.
- Metadados GitHub são públicos; download REST do artefato sem autenticação retorna `401`. O conector desta conversa não provisiona uma credencial para o agendador.
- Docker real respondeu versão `29.9.3`; imagem `client-agent-qa:phase1` e volume `client-agent-qa-codex-auth` presentes. Uma sonda sem rede confirmou apenas a presença de `auth.json` não vazio, sem ler seu conteúdo. Isso não comprova que a sessão ainda autentica.
- O responsável confirmou nesta conversa que DEV está separado e o Preview está vinculado apenas à branch `dev`. Registrar essa declaração no atestado da identidade acima; não presumir isolamento de outras builds sem evidência correspondente.
- Duas consultas reais do executor preservaram a mesma baseline e uma única entrada `arantesgabriel/loti/47036956739/1`, bloqueada como `artifact_download_auth_required`; nenhuma auditoria foi iniciada nessas consultas.
- Testes Node do contrato: seis aprovados, incluindo leitura do ZIP real e rejeições de workflow/evento/branch/SHA/tentativa, expiração, digest, tamanho e caminho. Lint direcionado e TypeScript passaram. Testes do host QA e bootstrap são registrados no workspace QA.
- Prova manual no caminho novo: `D:\Gabriel\ClientAgentQA\reports\loti\20261203-060246-00314e8b6cfd4bcd9e3a370d978ef5af`. O validador aprovou três cenários (AUTO-AUTH, AUTO-PERSONAL, AUTO-NAV), sem achados. Quatorze chamadas MCP foram registradas. Dez controles de isolamento passaram, incluindo bloqueio de mutações no proxy. A recomendação de produto continua inconclusiva pela cobertura limitada.
- Nessa prova manual, o processo do container foi encerrado de forma controlada durante a espera pela saída; os eventos finais e o relatório válido foram recebidos, com código final zero. A mensagem `Reading additional input from stdin` não comprovava bloqueio: o agente havia executado a missão. O launcher passou a fechar stdin explicitamente no modo sem TTY, preservando o modo interativo.
- Tarefa Windows registrada após validação da prova manual. Primeiro disparo natural observado: `2026-12-03T03:07:52-03:00`; fila entrou em `running` para o run/tentativa exatos, sem uso de Start-ScheduledTask nesta prova.
- Prova automática concluída às `03:10:23-03:00`, com `LastTaskResult: 0`: `D:\Gabriel\ClientAgentQA\reports\loti\20261203-060805-d04eb415201d4be9abcb6546b2ec110c`. O bootstrap comprovou login e reload; o agente realizou 16 chamadas MCP e aprovou os três cenários de leitura. O relatório passou no validador existente; as dez sondas de isolamento passaram. A inspeção dos seis arquivos Markdown/JSON de cada relatório não encontrou padrões de tokens, senhas, bypass ou cookies exportados.
- Desativação real: a tarefa permaneceu Disabled durante o horário `03:12:52-03:00`, sem alterar a última execução (`03:07:52-03:00`) ou disparar outra auditoria. A prontidão do modo manual continuou aprovada. Evidência: `D:\Gabriel\ClientAgentQA-state\scheduler-disable-proof.json`.
- Deduplicação após conclusão: uma nova execução de `qa-poll.ps1 -Mode Once` manteve uma única entrada, o mesmo caminho de relatório e a mesma quantidade de diretórios de auditoria. Não houve novo QA. Evidência: `D:\Gabriel\ClientAgentQA-state\dedup-completed-proof.json`. A tarefa foi reabilitada, ficando Ready com a última execução bem-sucedida.
- Verificações finais: 33 checks PowerShell do host, quatro testes Node de bootstrap, nove checks Python da política de leitura e seis testes Node do contrato Loti passaram. A fixture de captura UTF-8 sem perfil passou. Lint completo, TypeScript e `git diff --check` passaram. Não houve mudança de schema, migração remota, push, novo deployment ou promoção de release.

O smoke de leitura não aprova publicação nem substitui cobertura funcional completa. O funcionamento após reboot depende de login do usuário, Docker Desktop operacional e sessão Codex válida; não houve reboot físico nesta prova. A recuperação de fila e as falhas de disponibilidade também possuem testes sintéticos no workspace QA.

O primeiro relatório automático precisou de uma correção reversível de codificação dos campos textuais: a captura nativa do Agendador havia interpretado UTF-8 como CP850. O launcher agora fixa UTF-8 sem depender do perfil interativo. A identidade, os resultados e as evidências da missão são os da execução original; isso não representa uma nova auditoria.
