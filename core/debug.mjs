// AEI debug engine: parse real errors, bounded repair with evidence.
export function parseError(text) {
  const s = String(text);
  const frames = [];
  for (const m of s.matchAll(/at\s+(?:[\w.$]+\s+\()?([^():]+):(\d+)(?::(\d+))?\)?/g))
    frames.push({ file:m[1], line:+m[2], col:m[3]?+m[3]:null });
  for (const m of s.matchAll(/File "([^"]+)", line (\d+)/g))
    frames.push({ file:m[1], line:+m[2], col:null });
  const kind =
    /SyntaxError/.test(s) ? 'syntax' :
    /Cannot find module|ModuleNotFoundError|No module named/.test(s) ? 'missing-dependency' :
    /ECONNREFUSED|ETIMEDOUT|fetch failed/.test(s) ? 'network' :
    /TypeError/.test(s) ? 'type' :
    /ReferenceError|NameError/.test(s) ? 'undefined-name' :
    /error TS\d+/.test(s) ? 'typescript' :
    /BUILD FAILED|compilation failed/i.test(s) ? 'build' : 'runtime';
  const firstLine = s.split('\n').find(l=>l.trim()) ?? '';
  const hints = {
    'syntax':'Check the reported line and the one above it (unclosed bracket/string).',
    'missing-dependency':'Verify the package is declared and installed; check import path casing.',
    'network':'Verify the service is up, host/port correct, and not firewalled.',
    'type':'Inspect the value at the top frame; guard null/undefined at the boundary.',
    'undefined-name':'Check spelling, scope, and whether the symbol is imported/declared.',
    'typescript':'Read the TS error code; fix the type, do not cast to any by default.',
    'build':'First compiler error is the cause; later errors are usually cascade.',
    'runtime':'Start at the top stack frame in project code, not library code.',
  };
  return { kind, message:firstLine.slice(0,300), frames:frames.slice(0,10), hint:hints[kind] };
}

// Bounded repair: apply candidate -> run tests -> keep only on green.
// applyFix/revert/runTests are injected; AEI never keeps an unverified patch.
export async function boundedRepair({ error, proposeFix, applyFix, revert, runTests, maxAttempts=3 }) {
  const parsed = parseError(error);
  const attempts = [];
  for (let i=1;i<=maxAttempts;i++) {
    const fix = await proposeFix(parsed, attempts);
    if (!fix) { attempts.push({ attempt:i, outcome:'no candidate proposed' }); break; }
    await applyFix(fix);
    const result = await runTests();
    if (result.ok) { attempts.push({ attempt:i, outcome:'tests green, fix kept' });
      return { repaired:true, parsed, attempts, fix }; }
    await revert(fix);
    attempts.push({ attempt:i, outcome:`tests failed (${result.detail ?? 'no detail'}), reverted` });
  }
  return { repaired:false, parsed, attempts,
           verdict:`Not repaired within ${maxAttempts} bounded attempts. Working version preserved.` };
}
