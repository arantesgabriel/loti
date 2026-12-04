#requires -Version 7.0
param(
  [ValidateSet('Plan','Install','Inspect','Start','Disable','Enable','Remove','Hide')][string]$Action = 'Plan',
  [string]$QaRoot = 'D:\Gabriel\ClientAgentQA',
  [string]$StateRoot = 'D:\Gabriel\ClientAgentQA-state',
  [string]$PrivateRoot = 'D:\Gabriel\ClientAgentQA-private',
  [string]$AccountsFile,
  [string]$AttestationFile,
  [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$TaskName = 'Loti-ClientAgentQA-DEV',
  [ValidateRange(2,60)][int]$IntervalMinutes = 5
)
$ErrorActionPreference = 'Stop'
# Windows Task Scheduler belongs to the host; this script never enters the QA image.
function Absolute-Argument([string]$Value) {
  if (![IO.Path]::IsPathFullyQualified($Value) -or $Value.Contains('"') -or $Value -match '[\r\n]') {
    throw 'Task paths must be absolute and cannot contain quotes or newlines.'
  }
  '"' + [IO.Path]::GetFullPath($Value) + '"'
}
$entry = Join-Path $QaRoot 'qa-poll.ps1'
$engine = Join-Path $PSHOME 'pwsh.exe'
if (!(Test-Path -LiteralPath $engine)) { $engine = Join-Path $PSHOME 'powershell.exe' }
if (!$AccountsFile) { $AccountsFile = Join-Path $PrivateRoot 'loti-qa-accounts.json' }
if (!$AttestationFile) { $AttestationFile = Join-Path $StateRoot 'dev-environment-approval.json' }
$taskArguments = '-NoLogo -NoProfile -NonInteractive -File ' + (Absolute-Argument $entry) +
  ' -Mode Once -StateRoot ' + (Absolute-Argument $StateRoot) +
  ' -GitHubTokenVault ' + (Absolute-Argument (Join-Path $PrivateRoot 'github-read.dpapi')) +
  ' -BypassVault ' + (Absolute-Argument (Join-Path $PrivateRoot 'vercel-bypass.dpapi')) +
  ' -AccountsFile ' + (Absolute-Argument $AccountsFile) +
  ' -AttestationFile ' + (Absolute-Argument $AttestationFile)
$hiddenLauncher = Join-Path $PSScriptRoot 'qa-hidden-launch.vbs'
$windowlessHost = Join-Path $env:SystemRoot 'System32\wscript.exe'
$hiddenArguments = '//B //NoLogo ' + (Absolute-Argument $hiddenLauncher) + ' ' +
  (Absolute-Argument $engine) + ' ' + $taskArguments
$null = Absolute-Argument $QaRoot
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$description = 'Loti DEV QA polling; owner interactive session; no release promotion.'
if ($Action -eq 'Plan') {
  [pscustomobject]@{task=$TaskName; user=$identity; executable=$windowlessHost; arguments=$hiddenArguments; worker=$engine;
    workingDirectory=$QaRoot; intervalMinutes=$IntervalMinutes; logonType='Interactive';
    multipleInstances='IgnoreNew'; installed=$false; requiresSuccessfulManualProof=$true}
  return
}
Import-Module ScheduledTasks -ErrorAction Stop
$existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($existing) {
  $owner = $existing.Principal.UserId
  try {
    $ownerSid = if ($owner -match '^S-1-') { $owner } else {
      ([Security.Principal.NTAccount]::new($owner)).Translate([Security.Principal.SecurityIdentifier]).Value
    }
  } catch { throw 'Task owner identity cannot be verified.' }
  if ($existing.Description -cne $description -or
      $ownerSid -cne [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) {
    throw 'A task with this name exists with a different owner or purpose.'
  }
}
switch ($Action) {
  'Hide' {
    if (!$existing -or @($existing.Actions).Count -ne 1) { throw 'Expected one action in the installed QA task.' }
    $current = $existing.Actions[0]
    if ($current.Execute -ieq $windowlessHost -and $current.Arguments.StartsWith('//B //NoLogo ' + (Absolute-Argument $hiddenLauncher))) {
      [pscustomobject]@{task=$TaskName; windowless=$true; changed=$false}; return
    }
    if ($current.Execute -ine $engine) { throw 'Unexpected worker executable; inspect the task before changing it.' }
    foreach ($file in @($hiddenLauncher,$windowlessHost)) {
      if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Windowless launcher is unavailable.' }
    }
    $arguments = '//B //NoLogo ' + (Absolute-Argument $hiddenLauncher) + ' ' +
      (Absolute-Argument $current.Execute) + ' ' + $current.Arguments
    $replacement = New-ScheduledTaskAction -Execute $windowlessHost -Argument $arguments -WorkingDirectory $current.WorkingDirectory
    Set-ScheduledTask -TaskName $TaskName -Action $replacement | Out-Null
    [pscustomobject]@{task=$TaskName; windowless=$true; changed=$true}
  }
  'Install' {
    if ($identity -match 'CodexSandbox') { throw 'Install from the real Windows account that owns Docker and the DPAPI vault.' }
    if ($existing) { throw 'Task already exists. Inspect or remove the owned task explicitly.' }
    foreach ($file in @($entry,$engine,$windowlessHost,$hiddenLauncher,$AccountsFile,$AttestationFile,
        (Join-Path $PrivateRoot 'github-read.dpapi'),(Join-Path $PrivateRoot 'vercel-bypass.dpapi'))) {
      if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Required host file missing. Run Plan and provision the host first.' }
    }
    # Proof is an auditable public result, never a credential or a generated success flag.
    $proof = Join-Path $StateRoot 'manual-proof.json'
    if (!(Test-Path -LiteralPath $proof -PathType Leaf)) { throw 'Validate the new command manually and record manual-proof.json before scheduling.' }
    $verified = Get-Content -Raw -LiteralPath $proof | ConvertFrom-Json
    if ($verified.schema -ne 1 -or $verified.functionalAudit -ne $true -or
        $verified.reportValidated -ne $true -or !$verified.reportPath) { throw 'Manual proof is incomplete.' }
    $report = Get-Content -Raw -LiteralPath (Join-Path $verified.reportPath 'execution.json') | ConvertFrom-Json
    if ($report.functionalAudit -ne $true -or $report.commit -cne $verified.commitSha -or
        $report.deployment -cne $verified.deployUrl) { throw 'Manual proof does not match its report.' }
    if (!$verified.contextPath -or !(Test-Path -LiteralPath $verified.contextPath -PathType Leaf)) { throw 'Manual proof requires its immutable run context.' }
    & (Join-Path $QaRoot 'validate-report.ps1') -Project loti -Report $verified.reportPath -RunContext $verified.contextPath -AttestationFile $AttestationFile
    if (!$?) { throw 'Manual proof report failed validation.' }
    $taskAction = New-ScheduledTaskAction -Execute $windowlessHost -Argument $hiddenArguments -WorkingDirectory $QaRoot
    $logon = New-ScheduledTaskTrigger -AtLogOn -User $identity
    $poll = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $IntervalMinutes)
    $principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 2) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    Register-ScheduledTask -TaskName $TaskName -Description $description -Action $taskAction -Trigger @($logon,$poll) -Principal $principal -Settings $settings | Select-Object TaskName,State
  }
  'Inspect' {
    if (!$existing) { [pscustomobject]@{task=$TaskName; installed=$false}; return }
    $info = Get-ScheduledTaskInfo -TaskName $TaskName
    [pscustomobject]@{task=$existing.TaskName; installed=$true; state=[string]$existing.State;
      windowless=($existing.Actions[0].Execute -ieq $windowlessHost -and $existing.Actions[0].Arguments.StartsWith('//B //NoLogo ' + (Absolute-Argument $hiddenLauncher)));
      user=$existing.Principal.UserId; lastRunTime=$info.LastRunTime;
      lastTaskResult=$info.LastTaskResult; nextRunTime=$info.NextRunTime}
  }
  'Start' { if (!$existing) { throw 'Task is not installed.' }; Start-ScheduledTask -TaskName $TaskName }
  'Disable' { if (!$existing) { throw 'Task is not installed.' }; Disable-ScheduledTask -TaskName $TaskName | Select-Object TaskName,State }
  'Enable' { if (!$existing) { throw 'Task is not installed.' }; Enable-ScheduledTask -TaskName $TaskName | Select-Object TaskName,State }
  'Remove' { if (!$existing) { throw 'Task is not installed.' }; Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false }
}
