// AEI model registry + S24 FE resource governor.
// License is per-checkpoint. No Gemma anywhere (Stephen's standing policy).
export const MODELS = [
  { id:'qwen3-4b-instruct-2507', name:'Qwen3-4B-Instruct-2507', lane:'general',
    paramsB:4.02, quant:'Q4_K_M', sizeGB:2.50, license:'Apache-2.0', commercial:true,
    nativeCtx:262144, fim:false, runtime:'llama.cpp',
    source:'huggingface.co/Qwen/Qwen3-4B-Instruct-2507',
    notes:'General/architecture lane. Non-thinking instruct, clean tool use.' },
  { id:'qwen2.5-coder-1.5b-instruct', name:'Qwen2.5-Coder-1.5B-Instruct', lane:'fast-coding',
    paramsB:1.54, quant:'Q4_K_M', sizeGB:1.0, license:'Apache-2.0', commercial:true,
    nativeCtx:32768, fim:true, runtime:'llama.cpp',
    source:'huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct',
    notes:'Battery/thermal lane, FIM completion.' },
  { id:'qwen2.5-coder-3b-instruct', name:'Qwen2.5-Coder-3B-Instruct', lane:'primary',
    paramsB:3.09, quant:'Q4_K_M', sizeGB:2.10, license:'Qwen-Research (non-commercial)',
    commercial:false, nativeCtx:32768, fim:true, runtime:'llama.cpp',
    source:'huggingface.co/Qwen/Qwen2.5-Coder-3B-Instruct',
    notes:'AEI primary (Stephen, 2026-12-24: AEI is non-commercial). Built with Qwen. Commercial use would need a separate Alibaba license.' },
  { id:'bitnet-b1.58-2b-4t', name:'BitNet b1.58-2B-4T', lane:'experimental',
    paramsB:2.4, quant:'I2_S', sizeGB:0.8, license:'MIT', commercial:true,
    nativeCtx:4096, fim:false, runtime:'bitnet.cpp',
    source:'huggingface.co/microsoft/bitnet-b1.58-2B-4T',
    notes:'Ternary efficiency experiment. General model, separate runtime.' },
];

export function assertModelAllowed(model) {
  if (/gemma/i.test(model.id) || /gemma/i.test(model.name))
    throw new Error(`Model policy violation: Gemma is excluded on AEI (${model.id})`);
  return model;
}
export function getModel(id) {
  const m = MODELS.find(m => m.id === id);
  if (!m) throw new Error(`Unknown model: ${id}`);
  return assertModelAllowed(m);
}
// Rough KV-cache estimate: bytes/token scales with layers*KV heads*head dim.
// Calibrated conservatively for 4B-class GQA models (~0.15 MB/token fp16 KV).
export function estimateMemoryGB(model, ctx) {
  const kvGB = ctx * 0.00015 * (model.paramsB / 4);
  return +(model.sizeGB + kvGB + 0.35).toFixed(2); // + runtime buffers
}

export const MODES = {
  'battery-saver':   { model:'qwen2.5-coder-1.5b-instruct', ctx:4096,  threads:2, batch:256 },
  'balanced':        { model:'qwen2.5-coder-3b-instruct',   ctx:8192,  threads:4, batch:512 },
  'high-performance':{ model:'qwen2.5-coder-3b-instruct',   ctx:16384, threads:6, batch:512 },
  'max-sustainable': { model:'qwen3-4b-instruct-2507',      ctx:16384, threads:8, batch:1024 },
};

// thermal: Android PowerManager thermal status 0=NONE..6=SHUTDOWN
export function planFor(mode='balanced', { ramGB=8, thermal=0, commercialBuild=false }={}) {
  let m = MODES[mode]; if (!m) throw new Error(`Unknown mode: ${mode}`);
  let steppedDown = null;
  if (thermal >= 3 && mode !== 'battery-saver') { // MODERATE+
    steppedDown = `thermal status ${thermal} >= MODERATE: stepped down to battery-saver`;
    m = MODES['battery-saver']; mode = 'battery-saver';
  }
  const model = getModel(m.model);
  if (commercialBuild && !model.commercial)
    throw new Error(`${model.id} is ${model.license}; excluded from commercial builds`);
  const estGB = estimateMemoryGB(model, m.ctx);
  const headroomGB = +(ramGB - estGB).toFixed(2);
  if (headroomGB < 1.0)
    throw new Error(`Plan needs ~${estGB}GB of ${ramGB}GB; headroom ${headroomGB}GB < 1GB floor`);
  return { mode, model:model.id, quant:model.quant, ctx:m.ctx, threads:m.threads,
           batch:m.batch, estMemoryGB:estGB, headroomGB, steppedDown,
           llamaArgs:`-m ${model.id}-${model.quant}.gguf -c ${m.ctx} -t ${m.threads} -b ${m.batch} --jinja` };
}

export function routeTask(task, opts={}) {
  // Deterministic routing priors; replaced by measured evidence via benchmarks.
  const t = String(task).toLowerCase();
  if (/\b(complete|fill.in|fim|autocomplete)\b/.test(t))
    return { ...planFor('battery-saver', opts), specialist:'frontend', why:'FIM completion -> fast coding lane' };
  if (/\b(security|vulnerab|threat|red.team|purple)\b/.test(t))
    return { ...planFor('balanced', opts), specialist:'purple-team', why:'security task -> balanced + purple-team scope' };
  if (/\b(architect|design system|distributed|scale)\b/.test(t))
    return { ...planFor('high-performance', opts), specialist:'architect', why:'architecture reasoning -> larger context' };
  return { ...planFor('balanced', opts), specialist:'full-stack', why:'default engineering lane' };
}
