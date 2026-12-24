// AEI repository intelligence: index, symbols, dependency graph, cycles, debt.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const SKIP = new Set(['node_modules','.git','dist','build','.next','vendor','__pycache__']);
const CODE_EXT = new Set(['.js','.mjs','.cjs','.ts','.tsx','.jsx','.py','.kt','.java','.go','.rs','.c','.cpp','.h','.php','.rb','.sh','.yml','.yaml','.toml','.json','.md']);

export function indexRepo(root, { maxFiles=5000, maxBytes=512*1024 }={}) {
  const files = [];
  (function walk(dir) {
    for (const e of readdirSync(dir, { withFileTypes:true })) {
      if (files.length >= maxFiles) return;
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(join(dir,e.name)); continue; }
      const p = join(dir,e.name), rel = relative(root,p);
      if (!CODE_EXT.has(extname(e.name))) continue;
      const st = statSync(p); if (st.size > maxBytes) continue;
      const text = readFileSync(p,'utf8');
      files.push({ path:rel, bytes:st.size, lines:text.split('\n').length,
                   symbols:extractSymbols(text), imports:extractImports(text), text });
    }
  })(root);
  const paths = new Set(files.map(f=>f.path));
  const edges = [];
  for (const f of files) for (const imp of f.imports) {
    const target = resolveImport(f.path, imp, paths);
    if (target) edges.push({ from:f.path, to:target, via:imp });
  }
  return { root, files:files.map(({text,...f})=>f), _text:new Map(files.map(f=>[f.path,f.text])),
           edges, cycles:findCycles(edges), stats:{
             files:files.length, lines:files.reduce((a,f)=>a+f.lines,0),
             symbols:files.reduce((a,f)=>a+f.symbols.length,0), edges:edges.length } };
}

export function extractSymbols(text) {
  const out = [];
  const pats = [
    /^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm,
    /^\s*(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/gm,
    /^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(/gm,
    /^\s*def\s+([A-Za-z_]\w*)/gm,
    /^\s*(?:suspend\s+)?fun\s+([A-Za-z_]\w*)/gm,
  ];
  for (const p of pats) for (const m of text.matchAll(p))
    out.push({ name:m[1], line:text.slice(0,m.index).split('\n').length });
  return out;
}
export function extractImports(text) {
  const out = [];
  for (const m of text.matchAll(/(?:from\s+|require\(|import\s+)['"]([^'"]+)['"]/g)) out.push(m[1]);
  for (const m of text.matchAll(/^\s*(?:from|import)\s+([\w.]+)/gm)) out.push(m[1]);
  return [...new Set(out)];
}
function resolveImport(fromPath, imp, paths) {
  if (!imp.startsWith('.')) return null;
  const dir = fromPath.split('/').slice(0,-1).join('/');
  const parts = (dir ? dir.split('/') : []).concat(imp.split('/'));
  const norm = [];
  for (const p of parts) { if (p==='..') norm.pop(); else if (p!=='.') norm.push(p); }
  const base = norm.join('/');
  for (const cand of [base, base+'.mjs', base+'.js', base+'.ts', base+'/index.mjs', base+'/index.js'])
    if (paths.has(cand)) return cand;
  return null;
}
export function findCycles(edges) {
  const adj = new Map();
  for (const e of edges) { if (!adj.has(e.from)) adj.set(e.from,[]); adj.get(e.from).push(e.to); }
  const cycles = [], state = new Map(), stack = [];
  (function dfs(n) {
    state.set(n,1); stack.push(n);
    for (const next of adj.get(n) ?? []) {
      if (state.get(next)===1) cycles.push(stack.slice(stack.indexOf(next)).concat(next));
      else if (!state.has(next)) dfs(next);
    }
    stack.pop(); state.set(n,2);
  })([...adj.keys()][0] ?? '');
  for (const n of adj.keys()) if (!state.has(n)) (function dfs2(x){
    state.set(x,1); stack.push(x);
    for (const next of adj.get(x) ?? []) {
      if (state.get(next)===1) cycles.push(stack.slice(stack.indexOf(next)).concat(next));
      else if (!state.has(next)) dfs2(next);
    }
    stack.pop(); state.set(x,2);
  })(n);
  return cycles;
}
export function searchRepo(index, query, { limit=20 }={}) {
  const q = query.toLowerCase(), hits = [];
  for (const [path,text] of index._text) {
    text.split('\n').forEach((line,i)=>{
      if (line.toLowerCase().includes(q))
        hits.push({ path, line:i+1, text:line.trim().slice(0,160) });
    });
  }
  return hits.slice(0,limit);
}
export function debtReport(index) {
  const debt = [];
  for (const f of index.files) {
    if (f.lines > 800) debt.push({ path:f.path, kind:'oversized-file', detail:`${f.lines} lines` });
    const text = index._text.get(f.path) ?? '';
    const todos = (text.match(/\b(TODO|FIXME|HACK|XXX)\b/g) ?? []).length;
    if (todos) debt.push({ path:f.path, kind:'todo-markers', detail:`${todos} marker(s)` });
  }
  for (const c of index.cycles) debt.push({ path:c[0], kind:'circular-dependency', detail:c.join(' -> ') });
  return debt;
}
