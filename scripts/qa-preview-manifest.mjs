import { writeFile } from 'node:fs/promises';
import { previewOrigin } from './qa-preview-origin.mjs';

const origin = previewOrigin(process.env.DEPLOY_URL);
const { DEPLOYMENT_ID, GITHUB_SHA, GITHUB_REF, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_REPOSITORY } = process.env;
if (GITHUB_REF !== 'refs/heads/dev' || !/^dpl_[a-zA-Z0-9]+$/.test(DEPLOYMENT_ID ?? '') ||
    !/^[a-f0-9]{40}$/.test(GITHUB_SHA ?? '') || !/^\d+$/.test(GITHUB_RUN_ID ?? '') ||
    !/^\d+$/.test(GITHUB_RUN_ATTEMPT ?? '') || GITHUB_REPOSITORY !== 'arantesgabriel/loti') {
  throw new Error('Metadados da execução DEV inválidos.');
}
await writeFile('qa-preview.json', JSON.stringify({
  schema: 1, deployUrl: origin, deploymentId: DEPLOYMENT_ID, commitSha: GITHUB_SHA,
  branch: 'dev', repository: GITHUB_REPOSITORY, runId: GITHUB_RUN_ID, runAttempt: GITHUB_RUN_ATTEMPT,
}, null, 2) + '\n', { mode: 0o600 });
