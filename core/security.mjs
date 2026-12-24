// AEI purple-team security scanner. Authorized-scope only: scans code the
// operator owns/controls. Findings carry evidence (file:line) and a class;
// "confirmed" requires a concrete pattern match, never a guess.
import { indexRepo } from './repo.mjs';

const RULES = [
  { id:'hardcoded-secret', sev:'critical', cls:'confirmed',
    re:/(?:api[_-]?key|secret|password|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i,
    title:'Hardcoded credential in source',
    fix:'Move to environment/secret store; rotate the exposed value.',
    detect:'Secret-scanning in CI (gitleaks) + pre-commit hook.' },
  { id:'aws-key', sev:'critical', cls:'confirmed', re:/AKIA[0-9A-Z]{16}/,
    title:'AWS access key ID in source', fix:'Revoke immediately; use IAM roles/env.',
    detect:'CloudTrail anomaly alerts on the key.' },
  { id:'cors-wildcard', sev:'high', cls:'config',
    re:/Access-Control-Allow-Origin['"]?\s*[:=,]\s*['"]\*['"]|cors\(\s*\)/,
    title:'Wildcard CORS', fix:'Allowlist explicit origins; never * with credentials.',
    detect:'Log Origin headers; alert on unexpected origins.' },
  { id:'eval-exec', sev:'high', cls:'potential', re:/\beval\s*\(|new Function\s*\(/,
    title:'Dynamic code evaluation', fix:'Replace with a parser/allowlisted dispatch.',
    detect:'CSP without unsafe-eval; runtime error telemetry.' },
  { id:'sql-concat', sev:'high', cls:'potential',
    re:/(?:query|execute)\s*\(\s*['"`][^'"`]*['"`]\s*\+/,
    title:'SQL built by string concatenation', fix:'Parameterized queries only.',
    detect:'DB query logging; WAF SQLi rules as defense-in-depth.' },
  { id:'tls-verify-off', sev:'high', cls:'config',
    re:/rejectUnauthorized\s*:\s*false|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true/,
    title:'TLS certificate verification disabled', fix:'Enable verification; pin if needed.',
    detect:'Egress monitoring for unexpected cert issuers.' },
  { id:'weak-hash-password', sev:'medium', cls:'potential',
    re:/createHash\(['"](?:md5|sha1)['"]\)/,
    title:'Weak hash (md5/sha1) — fatal if used for passwords',
    fix:'argon2id/bcrypt for passwords; SHA-256+ for integrity.',
    detect:'Auth telemetry: credential-stuffing patterns.' },
  { id:'debug-enabled', sev:'medium', cls:'config', re:/debug\s*[:=]\s*true/i,
    title:'Debug mode enabled', fix:'Gate debug behind env; default off in production.',
    detect:'Startup config audit log.' },
  { id:'bind-all-interfaces', sev:'medium', cls:'config',
    re:/listen\([^)]*['"]0\.0\.0\.0['"]|host\s*[:=]\s*['"]0\.0\.0\.0['"]/,
    title:'Service binds all interfaces', fix:'Bind 127.0.0.1 unless exposure is intended + authed.',
    detect:'Port-scan diffing against expected exposure.' },
];

export function scanText(path, text) {
  const findings = [];
  text.split('\n').forEach((line,i)=>{
    if (line.includes('aei-scan:allow')) return; // labelled test fixture
    for (const r of RULES) if (r.re.test(line))
      findings.push({ rule:r.id, severity:r.sev, class:r.cls, title:r.title,
        path, line:i+1, evidence:line.trim().slice(0,140),
        remediation:r.fix, detection:r.detect,
        regressionTest:`assert no match for ${r.id} pattern in ${path} (scanner rule ${r.id})` });
  });
  return findings;
}
export function scanRepo(root) {
  const idx = indexRepo(root);
  const findings = [];
  for (const [path,text] of idx._text) findings.push(...scanText(path,text));
  const bySeverity = {};
  for (const f of findings) bySeverity[f.severity] = (bySeverity[f.severity]??0)+1;
  return { root, scannedFiles:idx.stats.files, findings, bySeverity,
           verdict: findings.some(f=>f.severity==='critical') ? 'FAIL: critical findings'
                  : findings.length ? 'REVIEW: findings present' : 'PASS: no findings' };
}
// Purple-team workflow: finding -> risk -> safe validation -> detection gap ->
// remediation -> regression test -> verification (re-scan must be clean).
export function purpleWorkflow(finding) {
  return { finding:`${finding.rule} at ${finding.path}:${finding.line}`,
    risk:`${finding.severity} / ${finding.class}: ${finding.title}`,
    safeValidation:'Reproduce against a local/authorized copy only; no third-party targets.',
    detectionOpportunity:finding.detection,
    remediation:finding.remediation,
    regressionTest:finding.regressionTest,
    verification:'Re-run scanRepo on the fixed tree; rule must produce zero matches.' };
}
export function verifyRemediation(root, ruleId) {
  const after = scanRepo(root).findings.filter(f=>f.rule===ruleId);
  return { rule:ruleId, remaining:after.length, verified:after.length===0 };
}
