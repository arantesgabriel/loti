import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { previewOrigin } from './qa-preview-origin.mjs';

export const QA_REPOSITORY = 'arantesgabriel/loti';
export const QA_WORKFLOW_ID = 391678999;
export const MAX_ARCHIVE_BYTES = 65536;
export const MAX_CONTRACT_BYTES = 16384;
const reject = () => { throw new Error('Contrato de Preview DEV incompatível.'); };
const positive = (value) => Number.isSafeInteger(value) && value > 0;

export function validateRun(run, runId, expectedSha) {
  if (!positive(run.id) || String(run.id) !== String(runId) ||
      run.repository?.full_name !== QA_REPOSITORY || !positive(run.repository?.id) ||
      run.head_repository?.full_name !== QA_REPOSITORY ||
      run.workflow_id !== QA_WORKFLOW_ID || run.name !== 'Loti - CI/CD' ||
      run.path !== '.github/workflows/migrations.yml' || run.event !== 'push' ||
      run.head_branch !== 'dev' || !/^[a-f0-9]{40}$/.test(expectedSha ?? '') || run.head_sha !== expectedSha ||
      run.status !== 'completed' || run.conclusion !== 'success' || !positive(run.run_attempt)) reject();
  return run;
}

export function validateArtifact(artifact, run, now = Date.now()) {
  const expiry = Date.parse(artifact.expires_at);
  if (!positive(artifact.id) || artifact.name !== `loti-qa-preview-${run.id}-${run.run_attempt}` ||
      artifact.expired !== false || !Number.isFinite(expiry) || expiry <= now ||
      !positive(artifact.size_in_bytes) || artifact.size_in_bytes > MAX_ARCHIVE_BYTES ||
      artifact.workflow_run?.id !== run.id || artifact.workflow_run?.head_branch !== 'dev' ||
      artifact.workflow_run?.head_sha !== run.head_sha ||
      artifact.workflow_run?.repository_id !== run.repository.id ||
      artifact.workflow_run?.head_repository_id !== run.repository.id ||
      !/^sha256:[a-f0-9]{64}$/.test(artifact.digest ?? '')) reject();
  return artifact;
}

export function validateContract(data, run) {
  const keys = ['schema','deployUrl','deploymentId','commitSha','branch','repository','runId','runAttempt'];
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).length !== keys.length || keys.some((key) => !Object.hasOwn(data, key)) ||
      data.schema !== 1 || data.repository !== QA_REPOSITORY || data.branch !== 'dev' ||
      data.commitSha !== run.head_sha || data.runId !== String(run.id) ||
      data.runAttempt !== String(run.run_attempt) || !/^dpl_[a-zA-Z0-9]+$/.test(data.deploymentId ?? '')) reject();
  // Match the supplied representation too: URL parsers normalize :443, dot paths and whitespace.
  if (typeof data.deployUrl !== 'string' ||
      !/^https:\/\/loti-[a-z0-9]{9}-arantesgabriels-projects\.vercel\.app\/?$/.test(data.deployUrl)) reject();
  return Object.freeze({ ...data, deployUrl: previewOrigin(data.deployUrl) });
}

// Never extract untrusted ZIP paths to disk. Accept one ordinary bounded entry only.
export function readContractZip(bytes, artifact) {
  if (!Buffer.isBuffer(bytes) || bytes.length > MAX_ARCHIVE_BYTES || bytes.length < 22 ||
      bytes.length !== artifact.size_in_bytes ||
      `sha256:${createHash('sha256').update(bytes).digest('hex')}` !== artifact.digest) reject();
  const end = bytes.length - 22;
  if (bytes.readUInt32LE(end) !== 0x06054b50 || bytes.readUInt16LE(end + 4) !== 0 ||
      bytes.readUInt16LE(end + 6) !== 0 || bytes.readUInt16LE(end + 8) !== 1 ||
      bytes.readUInt16LE(end + 10) !== 1 || bytes.readUInt16LE(end + 20) !== 0) reject();
  const size = bytes.readUInt32LE(end + 12), offset = bytes.readUInt32LE(end + 16);
  if (size < 46 || offset + size !== end || offset > end - 46 ||
      bytes.readUInt32LE(offset) !== 0x02014b50) reject();
  const flags = bytes.readUInt16LE(offset + 8), method = bytes.readUInt16LE(offset + 10);
  const compressed = bytes.readUInt32LE(offset + 20), uncompressed = bytes.readUInt32LE(offset + 24);
  const nameLength = bytes.readUInt16LE(offset + 28), extra = bytes.readUInt16LE(offset + 30);
  const comment = bytes.readUInt16LE(offset + 32), local = bytes.readUInt32LE(offset + 42);
  const name = bytes.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
  if (size !== 46 + nameLength + extra + comment || name !== 'qa-preview.json' ||
      (flags & ~0x808) !== 0 || ![0,8].includes(method) || uncompressed < 2 ||
      uncompressed > MAX_CONTRACT_BYTES || compressed > MAX_ARCHIVE_BYTES ||
      bytes.readUInt16LE(offset + 34) !== 0 ||
      (bytes.readUInt32LE(offset + 38) >>> 16 & 0xf000) === 0xa000 ||
      local !== 0 || offset < 30 || bytes.readUInt32LE(local) !== 0x04034b50 ||
      bytes.readUInt16LE(local + 6) !== flags || bytes.readUInt16LE(local + 8) !== method) reject();
  const localNameLength = bytes.readUInt16LE(local + 26), localExtra = bytes.readUInt16LE(local + 28);
  const start = local + 30 + localNameLength + localExtra;
  if (bytes.subarray(local + 30, local + 30 + localNameLength).toString('utf8') !== name ||
      start + compressed > offset) reject();
  const packed = bytes.subarray(start, start + compressed);
  const result = method === 8 ? inflateRawSync(packed, { maxOutputLength: MAX_CONTRACT_BYTES }) : packed;
  if (result.length !== uncompressed) reject();
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(result));
}
