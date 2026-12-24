// AEI benchmarks: deterministic system checks (no model needed) + model tasks
// scored by executed/pattern checks. Numbers come from runs, never copied.
import { planFor, routeTask, MODELS } from './models.mjs';
import { scanText } from './security.mjs';
import { parseError } from './debug.mjs';
import { planTask, SPECIALISTS } from './agents.mjs';

export function systemBenchmarks() {
  const checks = [];
  const t = (name, fn) => { try { checks.push({ name, ok:!!fn() }); }
                            catch(e) { checks.push({ name, ok:false, detail:e.message }); } };
  t('balanced plan fits 8GB with >=1GB headroom', ()=>planFor('balanced').headroomGB>=1);
  t('thermal step-down to battery-saver', ()=>planFor('high-performance',{thermal:3}).mode==='battery-saver');
  t('no Gemma in registry', ()=>!MODELS.some(m=>/gemma/i.test(m.id)));
  t('non-commercial primary excluded from commercial build', ()=>{
    try { planFor('balanced',{commercialBuild:true}); return false; } catch { return true; } });
  t('scanner catches hardcoded secret', ()=>scanText('x.js',"const apiKey = 'abcdefghijklmnop1234';").length>0); // aei-scan:allow fixture
  t('scanner clean on benign code', ()=>scanText('x.js','const x = 1 + 2;').length===0);
  t('error parser classifies missing module', ()=>parseError("Error: Cannot find module './foo'").kind==='missing-dependency');
  t('router sends security task to purple-team', ()=>routeTask('audit auth security').specialist==='purple-team');
  t('planner includes qa + code-review gates', ()=>{
    const p = planTask('build an API'); return p.specialists.includes('qa') && p.specialists.includes('code-review'); });
  t('11 specialists registered', ()=>Object.keys(SPECIALISTS).length===11);
  const passed = checks.filter(c=>c.ok).length;
  return { checks, passed, total:checks.length, ok:passed===checks.length };
}

export const MODEL_TASKS = [
  { id:'code-fib', domain:'code', prompt:'Write a JavaScript function fib(n) returning the nth Fibonacci number. Code only.',
    check:o=>/function\s+fib|fib\s*=/.test(o) },
  { id:'debug-null', domain:'debugging', prompt:'Why does `const x=null; x.length` throw, and what is the fix? One sentence.',
    check:o=>/null|undefined/i.test(o) },
  { id:'arch-queue', domain:'architecture', prompt:'Name one reason to put a queue between an API and a worker. One sentence.',
    check:o=>/decouple|backpressure|retry|scale|buffer|async/i.test(o) },
  { id:'devops-health', domain:'devops', prompt:'Write a Docker HEALTHCHECK line for an HTTP service on port 8080.',
    check:o=>/HEALTHCHECK/i.test(o) && /8080/.test(o) },
  { id:'sec-cors', domain:'security', prompt:'Why is Access-Control-Allow-Origin: * dangerous with credentials? One sentence.',
    check:o=>/credential|origin|any site|attacker/i.test(o) },
];
export async function modelBenchmarks(modelClient) {
  if (!modelClient) throw new Error('No model client: model benchmarks require a loaded model. Not simulated.');
  const results = [];
  for (const task of MODEL_TASKS) {
    const t0 = Date.now();
    const out = String(await modelClient({ specialist:'full-stack', stage:'benchmark', prompt:task.prompt }));
    results.push({ id:task.id, domain:task.domain, ok:task.check(out),
                   ms:Date.now()-t0, chars:out.length });
  }
  return { results, passed:results.filter(r=>r.ok).length, total:results.length };
}
export function detectRegressions(baseline, current) {
  const out = [];
  for (const r of current.results) {
    const b = baseline.results.find(x=>x.id===r.id);
    if (b?.ok && !r.ok) out.push({ id:r.id, kind:'regression', action:'roll back candidate; requiresApproval:true' });
  }
  return out;
}
