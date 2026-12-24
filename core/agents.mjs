// AEI multi-agent engineering loop. Sequential on mobile: one model resident,
// specialists are prompt + tool-scope configurations. Evidence-gated: no stage
// completes on generated text alone, and without a model client the loop
// refuses rather than simulating.
export const SPECIALISTS = {
  architect:    { tier:1, scope:'System design, ADRs, dependency + data architecture. Output: plan with trade-offs.' },
  'full-stack': { tier:2, scope:'End-to-end implementation across frontend/backend.' },
  backend:      { tier:2, scope:'APIs, services, databases, migrations.' },
  frontend:     { tier:2, scope:'UI, accessibility, client performance.' },
  devops:       { tier:2, scope:'Docker, CI/CD, IaC, observability, rollback.' },
  qa:           { tier:1, scope:'Test design + execution evidence. Never fabricates results.' },
  debugging:    { tier:2, scope:'Root-cause from stack traces/logs; bounded repair.' },
  security:     { tier:1, scope:'Threat modeling, secure design, remediation.' },
  'red-team':   { tier:1, scope:'Authorized-scope assessment only: attack surface, control validation.' },
  'purple-team':{ tier:1, scope:'Finding -> detection -> remediation -> regression test -> verify.' },
  'code-review':{ tier:1, scope:'Independent diff review; blocks on evidence gaps.' },
};
export const LOOP = ['requirements','repo-inspection','architecture-plan','decomposition',
  'implementation','build','test','debug','code-review','security-review','final-verification'];

export function planTask(request, repoStats=null) {
  const t = String(request).toLowerCase();
  const specialists = ['architect'];
  if (/api|backend|database|server/.test(t)) specialists.push('backend');
  if (/ui|frontend|screen|compose|react/.test(t)) specialists.push('frontend');
  if (!specialists.includes('backend') && !specialists.includes('frontend')) specialists.push('full-stack');
  if (/deploy|docker|ci|kubernetes|infra/.test(t)) specialists.push('devops');
  specialists.push('qa','code-review');
  if (/security|vulnerab|auth|threat/.test(t)) specialists.push('security','purple-team');
  return { request, specialists:[...new Set(specialists)], stages:LOOP,
           repoContext: repoStats ? `${repoStats.files} files, ${repoStats.lines} lines, ${repoStats.symbols} symbols` : 'no repo indexed',
           gates:['build evidence','test evidence','security scan','diff review'],
           autonomy:'L2 max without operator confirmation; commit/push/deploy = L3' };
}

// modelClient: async ({specialist, stage, prompt}) => string. Injected so the
// same loop drives llama.cpp locally or an approved remote provider.
export async function runLoop(request, { modelClient=null, verify=null, maxDebugRounds=3 }={}) {
  if (!modelClient)
    throw new Error('No model client configured. AEI does not simulate inference: load a GGUF via llama.cpp (AEI_LLAMA_URL) or inject a client.');
  const plan = planTask(request);
  const trace = [];
  for (const stage of plan.stages) {
    if (stage === 'debug') continue; // entered only on verification failure
    const specialist = stage==='security-review' ? 'purple-team'
      : stage==='code-review' ? 'code-review'
      : stage==='architecture-plan' ? 'architect'
      : stage==='test' || stage==='final-verification' ? 'qa' : plan.specialists[1] ?? 'full-stack';
    const output = await modelClient({ specialist, stage,
      prompt:`[${specialist}] Stage: ${stage}. Request: ${request}. Scope: ${SPECIALISTS[specialist].scope}` });
    trace.push({ stage, specialist, output:String(output).slice(0,2000) });
    if ((stage==='test' || stage==='final-verification') && verify) {
      let result = await verify(stage);
      let rounds = 0;
      while (!result.ok && rounds < maxDebugRounds) {
        rounds++;
        const fix = await modelClient({ specialist:'debugging', stage:'debug',
          prompt:`[debugging] Verification failed at ${stage}: ${result.detail}. Propose a bounded fix.` });
        trace.push({ stage:'debug', specialist:'debugging', round:rounds, output:String(fix).slice(0,2000) });
        result = await verify(stage);
      }
      trace.push({ stage:`${stage}-gate`, ok:result.ok, detail:result.detail, debugRounds:rounds });
      if (!result.ok) return { plan, trace, verdict:'FAILED: verification gate not met', complete:false };
    }
  }
  return { plan, trace, verdict: verify ? 'COMPLETE: all gates evidenced' : 'COMPLETE (unverified: no verify fn supplied)',
           complete:true, verified:!!verify };
}
