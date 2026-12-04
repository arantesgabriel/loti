import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { previewOrigin } from './qa-preview-origin.mjs';

// Host-side adapter: never run GitHub credentials inside the Client Agent sandbox.
const [runId, expectedSha] = process.argv.slice(2);
if (!/^\d+$/.test(runId ?? '') || !/^[a-f0-9]{40}$/.test(expectedSha ?? '')) {
  throw new Error('Informe o ID da execução e o SHA completo esperado.');
}
const repo = 'arantesgabriel/loti';
const call = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let dir;
try {
  const run = JSON.parse(call(['api', `repos/${repo}/actions/runs/${runId}`]));
  if (run.id !== Number(runId) || run.head_branch !== 'dev' || run.head_sha !== expectedSha ||
      run.path !== '.github/workflows/migrations.yml' || run.status !== 'completed' ||
      run.conclusion !== 'success' || !Number.isSafeInteger(run.run_attempt)) {
    throw new Error('Execução incompatível.');
  }
  dir = await mkdtemp(join(tmpdir(), 'loti-qa-preview-'));
  const artifact = `loti-qa-preview-${runId}-${run.run_attempt}`;
  call(['run', 'download', runId, '--repo', repo, '--name', artifact, '--dir', dir]);
  const data = JSON.parse(await readFile(join(dir, 'qa-preview.json'), 'utf8'));
  if (data.schema !== 1 || data.repository !== repo || data.branch !== 'dev' ||
      data.commitSha !== expectedSha || data.runId !== runId || data.runAttempt !== String(run.run_attempt) ||
      !/^dpl_[a-zA-Z0-9]+$/.test(data.deploymentId ?? '')) {
    throw new Error('Contrato incompatível com a execução.');
  }
  data.deployUrl = previewOrigin(data.deployUrl);
  console.log(JSON.stringify(data));
} catch {
  console.error('Não foi possível obter um contrato de Preview DEV válido para o SHA informado.');
  process.exitCode = 1;
} finally {
  if (dir) await rm(dir, { recursive: true, force: true });
}
