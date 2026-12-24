# AEI Open-Source Research Catalog

Researched 2026-12-24. Every incorporated component records origin, license,
and integration method. Publicly accessible ≠ unrestricted reuse; the license
is a property of the checkpoint, not the family.

## Models

### Qwen3-4B-Instruct-2507 — GENERAL / ARCHITECTURE LANE
- Origin: Alibaba Qwen team. License: **Apache-2.0**.
- 4.02B params (3.6B non-embedding), 262K native context (cap 8–16K on phone),
  non-thinking instruct (no `<think>` blocks — clean for tool-driven agents).
- GGUF Q4_K_M ≈ 2.50 GB; Q5_K_M ≈ 2.95–2.98 GB. Fits 8 GB with KV headroom.
- Why: largest Apache-clean model that fits the S24 FE comfortably; general +
  code + instruction following; QLoRA fine-tuning is well-trodden (Unsloth/TRL).
- Sources: huggingface.co/Qwen/Qwen3-4B-Instruct-2507; GGUF builds by
  unsloth/bartowski/ggufvault (Apache-2.0, quantized = modified per §4(b)).

### Qwen2.5-Coder-1.5B-Instruct — FAST CODING LANE
- License: **Apache-2.0** (0.5/1.5/7/14/32B Coder sizes are Apache).
- Code-specialized, FIM support, Q4_K_M ≈ 1.0 GB. Battery/thermal mode and
  completion lane; also the fallback when the 4B thermally throttles.

### Qwen2.5-Coder-3B-Instruct — PRIMARY (AEI is non-commercial)
- License: **Qwen Research License — non-commercial** (research/evaluation
  only; commercial use requires a separate license from Alibaba; fine-tunes
  must display "Built with Qwen"). Many GGUF mirrors mislabel it Apache-2.0;
  the upstream checkpoint license governs.
- Q4_K_M ≈ 1.93–2.10 GB, ~2.8 GiB total at 8K context. Strong coder for its
  size, which is exactly why the license trap matters.
- AEI policy: Stephen declared AEI non-commercial on 2026-12-24, so this is
  the primary model and fine-tune target, with "Built with Qwen" displayed.
  The registry still excludes it from any commercial build profile.

### Qwen3-Coder — REJECTED FOR PHONE
- Official sizes: 480B-A35B, 30B-A3B, Coder-Next (80B-A3B). Even 3B-active
  MoE needs ~17–22 GB at 4-bit for all experts. Server/remote lane only.

### BitNet b1.58-2B-4T — EXPERIMENTAL LANE
- Microsoft, **MIT**, 2.4B ternary params trained on 4T tokens; bitnet.cpp
  (MIT) reports 1.37–5.07× ARM speedups vs full precision.
- Caveats: general model, not coding-specialized; separate runtime; ARM/Android
  build reports are mixed. Keep as an efficiency experiment, not the core.

### DeepSeek-Coder 1.3B / StarCoder2 3B / IBM Granite Code — NOT SELECTED
- Older, weaker instruction/tool behavior at phone sizes than the Qwen lanes;
  StarCoder2 licensing (BigCode OpenRAIL-M) adds use restrictions. Revisit
  only if phone benchmarks contradict the Qwen picks.

## Inference

- **llama.cpp / GGML (MIT)** — primary runtime. Android arm64-v8a via NDK
  CMake: `-DGGML_CPU_KLEIDIAI=ON -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF
  -DGGML_LLAMAFILE=OFF -DLLAMA_OPENSSL=OFF -DANDROID_ABI=arm64-v8a
  -DANDROID_PLATFORM=android-28`. The `examples/llama.android` project enables
  KleidiAI automatically for arm64-v8a. KleidiAI = Arm CPU microkernels;
  runtime selects kernels by detected CPU features (dotprod/i8mm on Exynos
  2400e class cores).
- **ExecuTorch / LiteRT** — viable alternatives; LiteRT-LM builds of
  Qwen2.5-Coder-3B exist. Deferred: GGUF + llama.cpp gives one artifact format
  across phone, VM, and server, and the OpenAI-compatible server for free.
- **MLC LLM** — deferred; TVM toolchain weight vs llama.cpp's Android path.

## Agents / coding tools (integration targets, not dependencies)

OpenCode, Aider, Continue, OpenHands, SWE-agent, LangGraph. AEI integrates via
its OpenAI-compatible local API (`/v1/chat/completions`, `/v1/models`) so these
tools can drive the on-device model; AEI does not vendor their code in v0.1.
Licenses vary (mostly Apache-2.0/MIT) — check per tool before bundling.

## Security knowledge & tooling

OWASP ASVS + Web Security Testing Guide (methodology), MITRE ATT&CK (tactics/
detection mapping), Semgrep / CodeQL / Trivy / Gitleaks / OWASP ZAP / Nuclei /
OSS-Fuzz (integration candidates for Phase 8; v0.1 scanner is AEI-native and
zero-dependency so it runs on-device). All testing authorized-scope only.

## Evaluation

SWE-bench / SWE-bench Verified, LiveCodeBench, HumanEval, MBPP, BigCode
Evaluation Harness. AEI's harness (`core/benchmark.mjs`) scores model tasks by
executed checks where possible; leaderboard numbers are never copied in as
AEI results — AEI numbers come from AEI runs on the target hardware.

## Datasets (training plane, provenance-gated)

The Stack v2, CodeSearchNet, CommitPack, SWE-bench tasks, documentation
corpora. Each requires license/provenance review, dedup, secret scanning, and
contamination checks before use (`training/validate-dataset.mjs` enforces the
schema + secret/quality gates). Synthetic examples only when correctness is
validated by execution. Never train on unverified generated code as authority.

## Observability

OpenTelemetry / Prometheus / Grafana for server-side planes; on-device:
structured audit log + Android thermal/battery/memory telemetry.
