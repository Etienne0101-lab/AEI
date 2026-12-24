#!/usr/bin/env node
// AEI dataset gate: provenance, license, secrets, validation, duplicates.
import { readFileSync } from 'node:fs';
const DOMAINS = new Set(['architecture','programming','debugging','devops',
  'infrastructure','security','testing','code-review']);
const SECRET = /(?:api[_-]?key|secret|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]|AKIA[0-9A-Z]{16}/i;
export function validateDataset(lines) {
  const errors = [], seen = new Set();
  lines.forEach((line,i)=>{
    if (!line.trim()) return;
    let ex; try { ex = JSON.parse(line); }
    catch { errors.push(`line ${i+1}: invalid JSON`); return; }
    for (const f of ['domain','instruction','response','source','license'])
      if (!ex[f]) errors.push(`line ${i+1}: missing ${f}`);
    if (ex.domain && !DOMAINS.has(ex.domain)) errors.push(`line ${i+1}: unknown domain ${ex.domain}`);
    if (ex.validated !== true) errors.push(`line ${i+1}: not validated (synthetic code must be execution-checked)`);
    if (SECRET.test(line)) errors.push(`line ${i+1}: secret pattern`); // aei-scan:allow fixture
    const key = (ex.instruction ?? '').slice(0,120);
    if (seen.has(key)) errors.push(`line ${i+1}: duplicate instruction`); seen.add(key);
  });
  return { ok:errors.length===0, errors, count:lines.filter(l=>l.trim()).length };
}
if (process.argv[1]?.endsWith('validate-dataset.mjs')) {
  const path = process.argv[2];
  if (!path) { console.error('Usage: node validate-dataset.mjs <train.jsonl>'); process.exit(2); }
  const r = validateDataset(readFileSync(path,'utf8').split('\n'));
  console.log(JSON.stringify(r,null,2)); process.exit(r.ok?0:1);
}
