import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODELS, planFor, routeTask, getModel } from '../models.mjs';
import { indexRepo, searchRepo, debtReport } from '../repo.mjs';
import { scanRepo, scanText, purpleWorkflow, verifyRemediation } from '../security.mjs';
import { generateDevOps } from '../devops.mjs';
import { planTask, runLoop, SPECIALISTS } from '../agents.mjs';
import { parseError, boundedRepair } from '../debug.mjs';
import { Memory } from '../memory.mjs';
import { systemBenchmarks, modelBenchmarks } from '../benchmark.mjs';
import { createAeiServer } from '../server.mjs';

function fixture() {
  const root = mkdtempSync(join(tmpdir(),'aei-'));
  writeFileSync(join(root,'a.mjs'), "import { b } from './b.mjs';\nexport function a(){ return b(); }\n// TODO refine\n");
  writeFileSync(join(root,'b.mjs'), "import { a } from './a.mjs';\nexport function b(){ return 1; }\n");
  return root;
}
test('registry: license lanes + no Gemma', () => {
  assert.ok(!MODELS.some(m=>/gemma/i.test(m.id)));
  assert.equal(getModel('qwen3-4b-instruct-2507').license,'Apache-2.0');
  assert.equal(getModel('qwen2.5-coder-3b-instruct').commercial,false);
});
test('governor: balanced fits 8GB, thermal steps down', () => {
  const p = planFor('balanced'); assert.ok(p.headroomGB>=1, JSON.stringify(p));
  assert.equal(planFor('max-sustainable',{thermal:4}).mode,'battery-saver');
  assert.equal(routeTask('security audit of auth').specialist,'purple-team');
});
test('repo intelligence: symbols, cycle, debt, search', () => {
  const idx = indexRepo(fixture());
  assert.equal(idx.stats.files,2); assert.ok(idx.stats.symbols>=2);
  assert.ok(idx.cycles.length>=1, 'a<->b cycle detected');
  assert.ok(debtReport(idx).some(d=>d.kind==='circular-dependency'));
  assert.ok(searchRepo(idx,'function a').length>=1);
});
test('security: finds secret + cors, purple workflow, verify remediation', () => {
  const root = fixture();
  writeFileSync(join(root,'bad.mjs'), // aei-scan:allow fixture
    "const apiKey = 'abcdefghijklmnop1234';\nres.setHeader('Access-Control-Allow-Origin','*');\n"); // aei-scan:allow fixture
  const r = scanRepo(root);
  assert.ok(r.findings.some(f=>f.rule==='hardcoded-secret' && f.class==='confirmed'));
  assert.ok(r.findings.some(f=>f.rule==='cors-wildcard'));
  assert.match(r.verdict,/FAIL/);
  const wf = purpleWorkflow(r.findings[0]);
  assert.ok(wf.regressionTest && wf.detectionOpportunity);
  writeFileSync(join(root,'bad.mjs'),'export const ok = true;\n');
  assert.equal(verifyRemediation(root,'hardcoded-secret').verified,true);
  assert.equal(scanText('x.js','const x=1;').length,0);
});
test('devops generators are secure-by-default', () => {
  const d = generateDevOps('node');
  assert.match(d['Dockerfile'],/USER node/);
  assert.match(d['docker-compose.yml'],/cap_drop/);
  assert.match(d['.github/workflows/ci.yml'],/permissions: \{ contents: read \}/);
  assert.match(d['ROLLBACK.md'],/Rollback/);
});
test('agent loop refuses without model; runs evidence-gated with stub client', async () => {
  await assert.rejects(()=>runLoop('build API'),/does not simulate/);
  const client = async ({stage})=>`stage ${stage} output`;
  const r = await runLoop('build an API with auth security',
    { modelClient:client, verify:async()=>({ok:true,detail:'tests green'}) });
  assert.equal(r.complete,true); assert.equal(r.verified,true);
  assert.ok(r.trace.some(t=>t.stage==='security-review'));
  assert.equal(Object.keys(SPECIALISTS).length,11);
  assert.ok(planTask('deploy docker').specialists.includes('devops'));
});
test('debug: parse + bounded repair keeps only green fixes', async () => {
  const p = parseError("TypeError: Cannot read properties of null\n    at run (/app/x.mjs:10:5)");
  assert.equal(p.kind,'type'); assert.equal(p.frames[0].line,10);
  let state='broken', tries=0;
  const r = await boundedRepair({ error:'TypeError: x',
    proposeFix:async()=>({patch:++tries}),
    applyFix:async f=>{ state = f.patch===2 ? 'fixed' : 'still-broken'; },
    revert:async()=>{ state='broken'; },
    runTests:async()=>({ ok:state==='fixed', detail:state }) });
  assert.equal(r.repaired,true); assert.equal(r.attempts.length,2);
});
test('memory persists with provenance', () => {
  const path = join(mkdtempSync(join(tmpdir(),'aei-mem-')),'memory.json');
  const m = new Memory(path); m.add('decision','Primary model Qwen3-4B','stephen');
  assert.equal(new Memory(path).search('qwen3').length,1);
});
test('benchmarks: system green; model bench refuses without client', async () => {
  const b = systemBenchmarks(); assert.equal(b.ok,true, JSON.stringify(b.checks.filter(c=>!c.ok)));
  await assert.rejects(()=>modelBenchmarks(null),/Not simulated/);
});
test('local API: models, health, honest 503 without upstream, auth', async () => {
  const srv = createAeiServer({ llamaUrl:null, token:'test-token' });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const h = { authorization:'Bearer test-token' };
  assert.equal((await fetch(`${base}/health`)).status,401);
  const models = await (await fetch(`${base}/v1/models`,{headers:h})).json();
  assert.ok(models.data.some(m=>m.id==='qwen3-4b-instruct-2507'));
  const chat = await fetch(`${base}/v1/chat/completions`,
    { method:'POST', headers:{...h,'content-type':'application/json'}, body:'{}' });
  assert.equal(chat.status,503);
  srv.close();
});
