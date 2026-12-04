import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { validateRun, validateArtifact, validateContract, readContractZip } from './qa-preview-contract.mjs';

const sha = '1fc5ca3fd0413485a0b3d72de47e9895c49b9ebe';
const run = { id:47036956739, run_attempt:1, repository:{id:1406210199,full_name:'arantesgabriel/loti'},
  head_repository:{full_name:'arantesgabriel/loti'}, workflow_id:391678999,name:'Loti - CI/CD',
  path:'.github/workflows/migrations.yml',event:'push',head_branch:'dev',head_sha:sha,status:'completed',conclusion:'success' };
const contract = {schema:1,deployUrl:'https://loti-6x6a109hx-arantesgabriels-projects.vercel.app',
  deploymentId:'dpl_Hm1bC3fD5xA2BgLvLSxoemEEfmka',commitSha:sha,branch:'dev',repository:'arantesgabriel/loti',runId:String(run.id),runAttempt:'1'};
const artifact = {id:15686159201,name:`loti-qa-preview-${run.id}-1`,expired:false,expires_at:'2026-12-10T04:46:41Z',
  size_in_bytes:369,digest:`sha256:${'a'.repeat(64)}`,workflow_run:{id:run.id,head_branch:'dev',head_sha:sha,repository_id:1406210199,head_repository_id:1406210199}};

test('exact repository, workflow, branch, event, SHA and attempt', () => {
  assert.equal(validateRun(run,run.id,sha),run);
  for (const change of [{workflow_id:2},{path:'.github/workflows/other.yml'},{name:'Other'},
    {head_branch:'main'},{event:'workflow_dispatch'},{conclusion:'failure'},{status:'in_progress'},
    {head_sha:'f'.repeat(40)},{run_attempt:0},{repository:{full_name:'other/loti'}},{head_repository:{full_name:'fork/loti'}}]) {
    assert.throws(()=>validateRun({...run,...change},run.id,sha));
  }
});
test('artifact identity, expiration, digest and size', () => {
  const now=Date.parse('2026-12-03T05:00:00Z');
  assert.equal(validateArtifact(artifact,run,now),artifact);
  for (const change of [{expired:true},{expires_at:'2026-12-01T00:00:00Z'},{expires_at:'invalid'},
    {name:`loti-qa-preview-${run.id}-2`},{size_in_bytes:65537},{digest:null},
    {workflow_run:{...artifact.workflow_run,head_sha:'f'.repeat(40)}},
    {workflow_run:{...artifact.workflow_run,head_repository_id:3}}]) {
    assert.throws(()=>validateArtifact({...artifact,...change},run,now));
  }
});
test('strict contract rejects alternate attempts, SHAs and nonliteral origins', () => {
  assert.deepEqual(validateContract(contract,run),contract);
  for (const change of [{schema:2},{extra:true},{runAttempt:'2'},{runId:run.id},{commitSha:'f'.repeat(40)},
    ...['https://dev.useloti.com',contract.deployUrl+':443',contract.deployUrl+'/a/..',
      ' '+contract.deployUrl,contract.deployUrl+'?x=1',contract.deployUrl+'#x',contract.deployUrl+'/login',
      contract.deployUrl.replace('https://','https://user@')].map(deployUrl=>({deployUrl}))]) {
    assert.throws(()=>validateContract({...contract,...change},run));
  }
});
function zipEntry(name,content) {
  const filename=Buffer.from(name), body=Buffer.from(content);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt32LE(body.length,18);local.writeUInt32LE(body.length,22);local.writeUInt16LE(filename.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50);central.writeUInt32LE(body.length,20);central.writeUInt32LE(body.length,24);central.writeUInt16LE(filename.length,28);
  const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(46+filename.length,12);end.writeUInt32LE(30+filename.length+body.length,16);
  return Buffer.concat([local,filename,body,central,filename,end]);
}
const metadata = bytes => ({size_in_bytes:bytes.length,digest:`sha256:${createHash('sha256').update(bytes).digest('hex')}`});
test('bounded ZIP parses a single literal entry without disk extraction',()=>{
  const bytes=zipEntry('qa-preview.json',JSON.stringify(contract));
  assert.deepEqual(readContractZip(bytes,metadata(bytes)),contract);
  for (const name of ['../qa-preview.json','other.json','nested/qa-preview.json']) {
    const bad=zipEntry(name,'{}');assert.throws(()=>readContractZip(bad,metadata(bad)));
  }
  const oversized=zipEntry('qa-preview.json',' '.repeat(16385));
  assert.throws(()=>readContractZip(oversized,metadata(oversized)));
  assert.throws(()=>readContractZip(bytes,{...metadata(bytes),digest:artifact.digest}));
  const multi=Buffer.from(bytes);multi.writeUInt16LE(2,multi.length-12);
  assert.throws(()=>readContractZip(multi,metadata(multi)));
});
test('real downloaded artifact can be inspected explicitly without network', {skip:!process.env.LOTI_QA_TEST_ZIP},async()=>{
  const bytes=await readFile(process.env.LOTI_QA_TEST_ZIP);
  assert.deepEqual(validateContract(readContractZip(bytes,metadata(bytes)),run),contract);
});
