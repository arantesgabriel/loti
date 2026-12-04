import { execFileSync } from 'node:child_process';
import { QA_REPOSITORY, MAX_ARCHIVE_BYTES, validateRun, validateArtifact,
  validateContract, readContractZip } from './qa-preview-contract.mjs';

// Host-side adapter: never run GitHub credentials inside the Client Agent sandbox.
const [runId, expectedSha] = process.argv.slice(2);
if (!/^\d+$/.test(runId ?? '') || !/^[a-f0-9]{40}$/.test(expectedSha ?? '')) {
  throw new Error('Informe o ID da execução e o SHA completo esperado.');
}
const repo = QA_REPOSITORY;
const call = (args, binary = false) => execFileSync('gh', args, {
  encoding: binary ? 'buffer' : 'utf8', maxBuffer: binary ? MAX_ARCHIVE_BYTES : 1048576,
  timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'],
});
try {
  const run = JSON.parse(call(['api', `repos/${repo}/actions/runs/${runId}`]));
  validateRun(run, runId, expectedSha);
  const name = `loti-qa-preview-${runId}-${run.run_attempt}`;
  const response = JSON.parse(call(['api', `repos/${repo}/actions/runs/${runId}/artifacts?name=${name}&per_page=100`]));
  if (response.total_count !== 1 || response.artifacts?.length !== 1) throw new Error('Artefato ausente ou ambíguo.');
  const artifact = validateArtifact(response.artifacts[0], run);
  const bytes = call(['api', `repos/${repo}/actions/artifacts/${artifact.id}/zip`], true);
  const data = validateContract(readContractZip(bytes, artifact), run);
  const current = JSON.parse(call(['api', `repos/${repo}/actions/runs/${runId}`]));
  validateRun(current, runId, expectedSha);
  if (current.run_attempt !== run.run_attempt) throw new Error('Tentativa alterada durante a leitura.');
  console.log(JSON.stringify(data));
} catch {
  console.error('Não foi possível obter um contrato de Preview DEV válido para o SHA informado.');
  process.exitCode = 1;
}
