// AEI local API: OpenAI-compatible, binds 127.0.0.1 by default, token auth.
// Forwards chat completions to a llama.cpp server (AEI_LLAMA_URL). Without an
// upstream model it returns 503 — it never simulates a completion.
import { createServer } from 'node:http';
import { MODELS, planFor } from './models.mjs';
import { systemBenchmarks } from './benchmark.mjs';

export function createAeiServer({ llamaUrl=process.env.AEI_LLAMA_URL ?? null,
                                  token=process.env.AEI_API_TOKEN ?? null }={}) {
  return createServer(async (req,res)=>{
    const send = (code,obj)=>{ res.writeHead(code,{'content-type':'application/json'});
                               res.end(JSON.stringify(obj)); };
    if (token && req.headers.authorization !== `Bearer ${token}`)
      return send(401,{ error:{ message:'unauthorized', type:'auth' } });
    const url = new URL(req.url,'http://127.0.0.1');
    if (url.pathname==='/health')
      return send(200,{ status:'ok', service:'aei', modelUpstream:llamaUrl?'configured':'none',
                        note:llamaUrl?undefined:'chat completions return 503 until AEI_LLAMA_URL points at llama.cpp' });
    if (url.pathname==='/v1/models')
      return send(200,{ object:'list', data:MODELS.map(m=>({ id:m.id, object:'model',
        owned_by:'aei', license:m.license, commercial:m.commercial })) });
    if (url.pathname==='/aei/status')
      return send(200,{ plan:planFor('balanced'), benchmarks:systemBenchmarks() });
    if (url.pathname==='/v1/chat/completions' && req.method==='POST') {
      if (!llamaUrl) return send(503,{ error:{ type:'no_model',
        message:'No local model upstream configured (set AEI_LLAMA_URL to a llama.cpp server). AEI does not simulate inference.' } });
      let body=''; for await (const c of req) body+=c;
      try {
        const upstream = await fetch(`${llamaUrl.replace(/\/$/,'')}/v1/chat/completions`,
          { method:'POST', headers:{'content-type':'application/json'}, body });
        res.writeHead(upstream.status,{'content-type':'application/json'});
        res.end(await upstream.text());
      } catch(e) { send(502,{ error:{ type:'upstream', message:`llama.cpp upstream unreachable: ${e.message}` } }); }
      return;
    }
    send(404,{ error:{ message:'not found', type:'routing' } });
  });
}
export function serve(port=8710) {
  const s = createAeiServer();
  s.listen(port,'127.0.0.1',()=>console.log(`AEI API on http://127.0.0.1:${port} (localhost only)`));
  return s;
}
