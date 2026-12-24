# AEI Model Specialization (Training Plane)

The phone does inference; training happens on external GPU infrastructure and
exports GGUF back to the device. Nothing here has been run yet — no GPU is
available in the Muse VM, and AEI does not claim a fine-tune that does not exist.

## Target

Base: **Qwen2.5-Coder-3B-Instruct** (Qwen Research License; AEI is non-commercial, Built with Qwen). Method: QLoRA (4-bit base,
LoRA r=16–32) via Unsloth/TRL, then merge → GGUF Q4_K_M/Q5_K_M export for
llama.cpp. Specialist adapters (architecture, DevOps, security/purple-team,
debugging) are trained as separate LoRAs and swapped sequentially on-device —
never multiple large models resident.

Any commercial AEI build would need a different base (Qwen3-4B-Instruct-2507,
Apache-2.0) or a separate Alibaba license.

## Dataset gates (enforced by validate-dataset.mjs)

Every example: `{domain, instruction, response, source, license, validated}`.
Rejected: missing provenance/license, secret patterns, unvalidated synthetic
code (`validated` must be true only when correctness was executed/checked),
near-duplicates. Domains: architecture, programming, debugging, devops,
infrastructure, security, testing, code-review.

## Run (external GPU, e.g. a rented 24 GB card — Stephen approves any spend)

```bash
node validate-dataset.mjs data/train.jsonl
pip install unsloth trl datasets
python train_qlora.py --data data/train.jsonl --out adapters/aei-v1
# then: merge + convert to GGUF with llama.cpp convert_hf_to_gguf.py,
# quantize Q4_K_M, benchmark with core/benchmark.mjs against the base model,
# keep only if it beats base on held-out tasks (governed improvement).
```
