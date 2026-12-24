#!/usr/bin/env node
// AEI CLI: models | repo <path> | scan <path> | devops [stack] | benchmark | plan "<task>" | serve [port]
import { MODELS, planFor, routeTask } from './models.mjs';
import { indexRepo, debtReport, searchRepo } from './repo.mjs';
import { scanRepo, purpleWorkflow } from './security.mjs';
import { generateDevOps } from './devops.mjs';
import { systemBenchmarks } from './benchmark.mjs';
import { planTask } from './agents.mjs';
import { serve } from './server.mjs';

const [cmd, arg] = process.argv.slice(2);
const out = o => console.log(JSON.stringify(o,null,2));
switch (cmd) {
  case 'models':
    out({ models:MODELS, plans:Object.fromEntries(
      ['battery-saver','balanced','high-performance','max-sustainable'].map(m=>[m,planFor(m)])) }); break;
  case 'repo': { const idx = indexRepo(arg ?? '.');
    out({ stats:idx.stats, cycles:idx.cycles, debt:debtReport(idx),
          searchExample:searchRepo(idx,'function',{limit:5}) }); break; }
  case 'scan': { const r = scanRepo(arg ?? '.');
    out({ ...r, purple:r.findings.slice(0,5).map(purpleWorkflow) }); break; }
  case 'devops': out(generateDevOps(arg ?? 'node')); break;
  case 'benchmark': out(systemBenchmarks()); break;
  case 'plan': out({ route:routeTask(arg ?? ''), plan:planTask(arg ?? '') }); break;
  case 'serve': serve(+(arg ?? 8710)); break;
  default: console.log('Usage: node cli.mjs models|repo <path>|scan <path>|devops [node|python]|benchmark|plan "<task>"|serve [port]');
}
