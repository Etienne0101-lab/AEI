# AEI Engineering Report

Continuously updated. Latest first.

## 2026-12-24 — v0.1.0 foundation (Phases 1, 2, 5–9 core, 11 shell)

Commissioned by Stephen Craun (master directive, same day). Built locally at
`~/workspace/apex-engineering-intelligence/`, pushed to Etienne0101-lab/AEI
on Stephen's instruction.

**Delivered**
- Research catalog with per-checkpoint licenses (`research/RESEARCH.md`).
  Key catch: Qwen2.5-Coder-3B-Instruct is Qwen Research (non-commercial),
  despite Apache-2.0 siblings and mislabelled GGUF mirrors. Primary model is
  therefore Qwen3-4B-Instruct-2507 Q4_K_M (~2.5 GB, Apache-2.0), fast lane
  Qwen2.5-Coder-1.5B-Instruct, 3B Coder as labelled research lane only,
  BitNet b1.58-2B-4T as MIT experimental lane. Qwen3-Coder (30B-A3B+) rejected
  for phone. No Gemma, enforced in the registry.
- Deterministic core (`core/`, zero dependencies): model registry + S24 FE
  resource governor (4 modes, thermal step-down, memory estimates), repo
  intelligence (index/symbols/import graph/cycles/debt/search), purple-team
  scanner (9 rules, evidence file:line, remediation + detection + regression
  test, verify-remediation), DevOps generators (secure Dockerfile/compose/CI/
  rollback), 11-specialist evidence-gated engineering loop (refuses without a
  model client), debug engine (error parsing + bounded repair that keeps only
  green fixes), persistent memory, benchmark harness, OpenAI-compatible
  localhost API with token auth that forwards to llama.cpp and returns an
  honest 503 without one.
- Android Kotlin/Jetpack Compose + JNI project: 8 studios wired to real local
  state (telemetry: RAM/battery/thermal; governor; GGUF import via SAF with
  SHA-256), no INTERNET permission, arm64-v8a, no root. Native bridge honestly
  reports llama.cpp not yet linked.
- Training plane: QLoRA pipeline for the 4B base + dataset validator
  (provenance/license/secret/validation/duplicate gates). Not run — no GPU.
- CI workflow template (`github-workflows/aei-android-build.yml`) using the
  runner-SDK recipe that produced ATMA's green build; Stephen pastes it into
  `.github/workflows/` (GitHub App cannot write workflow files).

**Verified (this VM, 2026-12-24)**
- `node --test core/test/aei.test.mjs` — **10/10 pass**.
- System benchmarks — **10/10**.
- AEI self-scan of its own repo — **PASS, no findings** (22 files scanned;
  labelled test fixtures allowlisted explicitly).
- Dataset validator on example data — ok. JSON/YAML parse — ok.

**Not proven / honest limits**
- No APK yet: no JDK/Android SDK in this VM; first compile is the Actions run
  after Stephen pastes the workflow. Compose/NDK versions are pinned but
  uncompiled — treat CI as the proof, as with ATMA/VALHOLO.
- llama.cpp not linked into the APK (Phase 3 next): no on-device inference,
  no tokens/sec claim. Expect single-digit to low-double-digit t/s for 4B Q4
  on Exynos CPU; the 1.5B lane exists for speed/thermal headroom.
- No fine-tune exists; training needs external GPU + Stephen's spend approval.
- Vector RAG, on-device tool execution, Semgrep/CodeQL/Trivy integrations,
  and measured model benchmarks are pending phases, not claimed.

**Next steps (Stephen's picks)**
1. Paste workflow → green APK → sideload → import Qwen3-4B Q4_K_M GGUF.
2. Phase 3: link llama.cpp + KleidiAI in the APK; measure t/s, RAM, thermals
   on the S24 FE; tune governor from real data.
3. Phase 4: QLoRA specialist adapters on external GPU; adopt only if they
   beat base on held-out AEI benchmarks.

## 2026-12-24 — v0.2.0 Phase 3: llama.cpp + KleidiAI linked in code

Stephen directed Phase 3 and declared AEI non-commercial, so
Qwen2.5-Coder-3B-Instruct becomes the primary model (Built with Qwen);
Qwen3-4B-Instruct-2507 moves to the general/architecture lane. Registry,
governor (balanced/high-performance = Coder-3B), Android plans, and the
QLoRA target updated; commercial-build profile still excludes the 3B.

- Pinned **llama.cpp v1.2.0** (stable, 2026-12-16, commit 7b923e60) via CMake
  FetchContent, statically linked, KleidiAI on (arm64-v8a only),
  GGML_NATIVE/OPENMP/LLAMAFILE/BACKEND_DL off, LLAMA_OPENSSL off.
- JNI bridge rewritten against the v1.2.0 API as verified from source:
  llama_model_load_from_file, llama_init_from_model, new batch_ext +
  llama_process decode path, sampler chain (top-k/top-p/temp/dist, greedy at
  temp 0), EOG stop, KV clear per request, measured pp/tg t/s, bench(pp,tg).
- Compose Workspace: load model with governor ctx/threads, ChatML generate
  on a background thread, measured stats; Model Laboratory: bench + unload.
- Verified here: native bridge **host syntax-compiles against pinned v1.2.0
  headers**; core tests + self-scan re-run (see commit). NOT verified: APK
  compile (CI, after Stephen pastes the workflow), on-device generation,
  KleidiAI kernel selection, t/s on the Exynos 2400e. No numbers claimed
  until Stephen's phone produces them.
