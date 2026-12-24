# APEX Engineering Intelligence (AEI) v0.2.0

Built with Qwen. AEI is a non-commercial project (Stephen, 2026-12-24).

Local-first, specialized software-engineering intelligence for Samsung Galaxy-class
Android devices. Reference hardware: **Galaxy S24 FE SM-S721U** (Exynos 2400e, 8 GB
LPDDR5X, ARM64). Designed and built by Stephen Craun in Brooklyn, New York.

AEI is not a chatbot wrapper. It is an engineering system: a compact coding model
running locally via llama.cpp, surrounded by deterministic tooling that does not
depend on the model being right — repository intelligence, an evidence-gated
multi-agent engineering loop, DevOps generators, a purple-team security scanner,
a bounded debug/repair engine, persistent project memory, benchmarks, and an
OpenAI-compatible local API.

## Honest status (v0.2.0, 2026-12-24 — Phase 3)

**Proven in this build (tests run, see `docs/ENGINEERING-REPORT.md`):**
- Zero-dependency Node core (`core/`): model registry + S24 FE resource governor,
  repository indexing/search/symbols/dependency cycles, security scanning with
  purple-team remediation + regression-test generation, DevOps artifact generation,
  stack-trace parsing + bounded repair loop, persistent memory, benchmark harness,
  OpenAI-compatible localhost API that forwards to a llama.cpp server.
- Android Kotlin/Jetpack Compose + JNI project (`android/`) with model import
  (Storage Access Framework), on-device resource telemetry (RAM, battery, thermal),
  and the eight engineering studios wired to real local state.

**Not yet proven — do not claim otherwise:**
- No APK has been built yet. This VM has no JDK/Android SDK; the first compile is
  the GitHub Actions run (`github-workflows/aei-android-build.yml`, Stephen pastes
  it into `.github/workflows/` — the GitHub App cannot write workflow files).
- Phase 3 links **llama.cpp v1.2.0** (pinned, FetchContent at build time) with
  **KleidiAI** statically into the APK: JNI load/generate/bench/unload, measured
  prompt/generation t/s. The native bridge host-compiles against the pinned
  v1.2.0 headers; the APK itself is still uncompiled until CI runs.
- No model has been fine-tuned yet. `training/` is a gated QLoRA pipeline +
  dataset validator; it needs external GPU infrastructure, by design.
- No on-device tokens/sec number exists yet. Any figure before Stephen's phone
  test would be fabrication. Expect single-digit to low-double-digit t/s for a
  4B Q4 model on Exynos CPU — usable for agent steps, not snappy chat.

## Model selection (license-checked, see research/RESEARCH.md)

| Lane | Model | Quant | Size | License | Role |
|---|---|---|---|---|---|
| Primary | Qwen2.5-Coder-3B-Instruct | Q4_K_M | ~1.93–2.10 GB | Qwen Research (non-commercial) | AEI is non-commercial; code-specialist primary + fine-tune target. Built with Qwen |
| General | Qwen3-4B-Instruct-2507 | Q4_K_M | ~2.50 GB | Apache-2.0 | Architecture/general lane, non-thinking, clean tool use |
| Fast coding | Qwen2.5-Coder-1.5B-Instruct | Q4_K_M | ~1.0 GB | Apache-2.0 | Battery/thermal mode, FIM completion |
| Experimental | BitNet b1.58-2B-4T | I2_S | ~0.4–0.8 GB | MIT | Separate bitnet.cpp lane; not a coding specialist |

Qwen3-Coder proper starts at 30B-A3B — not a phone model. No Gemma anywhere
(Stephen's standing model policy), enforced in `core/models.mjs`.

## Quick start (core)

```bash
cd core
node --test test/aei.test.mjs                 # full verification suite
node cli.mjs models               # registry + governor plans for the S24 FE
node cli.mjs repo ..              # index this repo: files, symbols, cycles, debt
node cli.mjs scan ..              # purple-team security scan
node cli.mjs devops node          # generate Dockerfile + compose + GH Actions
node cli.mjs benchmark            # deterministic system benchmarks
AEI_LLAMA_URL=http://127.0.0.1:8080 node cli.mjs serve   # OpenAI-compatible API
```

Without `AEI_LLAMA_URL`, `/v1/chat/completions` returns 503 with the reason.
AEI never simulates model output.

## Layout

- `architecture/AEI.md` — prime directive, planes, autonomy tiers, roadmap, acceptance map
- `research/RESEARCH.md` — open-source catalog with licenses and sources
- `core/` — deterministic engineering core (Node, zero dependencies)
- `android/` — Kotlin/Compose app + JNI bridge
- `training/` — QLoRA specialization pipeline (external GPU), dataset gates
- `docs/ENGINEERING-REPORT.md` — continuously updated status, tests, limits
