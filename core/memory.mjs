// AEI persistent project memory: typed entries with provenance, atomic writes.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
export class Memory {
  constructor(path) { this.path = path;
    this.data = existsSync(path) ? JSON.parse(readFileSync(path,'utf8'))
                                 : { entries:[], created:new Date().toISOString() }; }
  add(kind, text, source='operator') {
    const e = { id:this.data.entries.length+1, kind, text, source, at:new Date().toISOString() };
    this.data.entries.push(e); this.save(); return e;
  }
  search(query) { const q = query.toLowerCase();
    return this.data.entries.filter(e=>e.text.toLowerCase().includes(q) || e.kind===q); }
  save() { const tmp = this.path + '.tmp';
    writeFileSync(tmp, JSON.stringify(this.data,null,2)); renameSync(tmp, this.path); }
}
