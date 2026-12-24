// AEI DevOps generators: deployment-ready artifacts, secure by default.
export function dockerfile(stack='node') {
  const base = {
    node:`FROM node:20-alpine AS deps\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nFROM node:20-alpine\nWORKDIR /app\nENV NODE_ENV=production\nCOPY --from=deps /app/node_modules ./node_modules\nCOPY . .\nUSER node\nEXPOSE 8080\nHEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/health || exit 1\nCMD ["node","server.mjs"]`,
    python:`FROM python:3.12-slim AS deps\nWORKDIR /app\nCOPY requirements.txt ./\nRUN pip install --no-cache-dir --prefix=/install -r requirements.txt\nFROM python:3.12-slim\nWORKDIR /app\nCOPY --from=deps /install /usr/local\nCOPY . .\nRUN useradd -m app\nUSER app\nEXPOSE 8080\nHEALTHCHECK CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8080/health')"\nCMD ["python","-m","app"]`,
  }[stack];
  if (!base) throw new Error(`Unknown stack: ${stack} (node|python)`);
  return base + '\n';
}
export function compose(service='app') {
  return `services:\n  ${service}:\n    build: .\n    restart: unless-stopped\n    read_only: true\n    cap_drop: [ALL]\n    security_opt: [no-new-privileges:true]\n    ports: ["127.0.0.1:8080:8080"]\n    environment:\n      - NODE_ENV=production\n    deploy:\n      resources:\n        limits: { memory: 512M }\n    logging:\n      driver: json-file\n      options: { max-size: "10m", max-file: "3" }\n`;
}
export function githubActions(stack='node') {
  const test = stack==='python'
    ? '      - uses: actions/setup-python@v5\n        with: { python-version: "3.12" }\n      - run: pip install -r requirements.txt && python -m pytest -q'
    : '      - uses: actions/setup-node@v4\n        with: { node-version: 20 }\n      - run: npm ci && npm test';
  return `name: CI\non: [push, pull_request]\npermissions: { contents: read }\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n${test}\n  docker:\n    needs: test\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: docker build -t app:ci .\n`;
}
export function rollbackPlan(service='app') {
  return [`# Rollback: ${service}`,
    '1. Identify last known-good image tag (recorded at deploy time).',
    '2. `docker compose pull` the previous tag; `docker compose up -d`.',
    '3. Verify /health and error rate for 5 minutes.',
    '4. If data migration ran, apply the paired down-migration before step 2.',
    '5. Record incident + cause in the engineering report.'].join('\n')+'\n';
}
export function generateDevOps(stack='node') {
  return { 'Dockerfile':dockerfile(stack), 'docker-compose.yml':compose(),
           '.github/workflows/ci.yml':githubActions(stack), 'ROLLBACK.md':rollbackPlan() };
}
