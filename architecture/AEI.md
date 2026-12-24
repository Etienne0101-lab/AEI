# AEI Architecture — Prime Directive

Commissioned by Stephen Craun, 2026-12-24. This document governs AEI expansion.
Build only on the foundation already there; never start over or delete previous
work unless Stephen explicitly instructs it.

## Mission

A locally executable, specialized AI software-engineering intelligence for
Galaxy-class Android (reference: S24 FE SM-S721U, Exynos 2400e, 8 GB RAM) that
can take a software objective from conception through architecture,
implementation, debugging, testing, deployment and maintenance — with evidence,
not generated confidence.

## Non-negotiables

1. **Real data only.** Never present sample/simulated/fallback output as real.
   No model loaded ⇒ say so (503), never fabricate a completion or a benchmark.
2. **Completion requires evidence.** A task is done when build/test/scan results
   say so, recorded in a verification report. Generated code alone is not done.
3. **Authorized security only.** Red/purple-team work runs against user-owned,
   explicitly authorized, local, or lab systems. No credential theft, no
   persistence, no destructive testing, no uncontrolled exploitation. Findings
   are classified confirmed / potential / false-positive / config / info, and
   "confirmed" requires evidence.
4. **No Gemma** anywhere (Stephen's model policy), enforced at the registry.
5. **License is per-checkpoint.** Qwen2.5-Coder-3B-Instruct is Qwen Research
   (non-commercial) despite Apache siblings. AEI is non-commercial (Stephen,
   2026-12-24), so it is the primary model; "Built with Qwen" is displayed.
   A commercial build profile excludes it in the registry.
6. **Phone is inference + orchestration.** Training/fine-tuning happens on
   external infrastructure; optimized GGUF adapters/models are exported to the
   device. No root, no bootloader modification, respect Samsung thermals.
7. **Private data stays local by default.** Local API binds 127.0.0.1, token
   auth, project-root isolation, command allowlists, approval for destructive
   actions, git rollback, audit log. External routing is opt-in and labelled.
8. **Governed self-improvement.** Benchmark → hypothesis → candidate → compare →
   keep or roll back. No uncontrolled self-modification of executable code;
   improvements are proposals until Stephen approves.

## Planes

- **Model plane** — llama.cpp (GGML, KleidiAI on arm64-v8a) running one GGUF at
  a time; sequential specialist scheduling, never multiple large models resident.
  Optional bitnet.cpp lane for BitNet. Cloud inference optional, never required.
- **Engineering plane** (`core/`) — deterministic tooling: repo intelligence,
  agent loop, DevOps generators, security scanner, debug engine, memory,
  benchmarks. Ports to Kotlin as the Android app matures; the JS core is the
  reference implementation and test oracle.
- **Android plane** (`android/`) — Kotlin/Jetpack Compose workstation, JNI
  bridge to the model plane, SAF project/model access, telemetry.
- **Training plane** (`training/`) — external QLoRA/adapter production with
  dataset provenance + validation gates; exports GGUF to the model plane.

## Autonomy tiers

- **L0** — answer/advise only.
- **L1** — read-only analysis (index, scan, plan).
- **L2** — write inside an isolated project root / worktree, run allowlisted
  tests/builds, produce diffs and verification reports.
- **L3** — operator-confirmed: commit, push, deploy, production-impacting or
  destructive actions. Always Stephen's explicit go. There is no L4.

## Engineering loop

REQUEST → REQUIREMENTS → REPO INSPECTION → ARCHITECTURE PLAN → DECOMPOSITION →
IMPLEMENTATION → BUILD → TEST → DEBUG (bounded) → CODE REVIEW → SECURITY
REVIEW → FINAL VERIFICATION. Each stage emits evidence; the loop cannot skip
verification, and a failed gate returns to DEBUG with a bounded attempt count.

## Specialist agents (sequential on mobile)

Architect, Full-Stack, Backend, Frontend, DevOps, QA, Debugging, Security,
Red-Team (authorized), Purple-Team, Code Review — coordinated by an
orchestrator. One model resident; specialists are system-prompt + tool-scope +
(optional) LoRA adapter configurations, not separate large models.

## Resource governor (S24 FE, 8 GB)

Modes: battery-saver (1.5B coder, 4K ctx, 2 threads), balanced (4B Q4_K_M,
8K ctx, 4 threads), high-performance (4B Q4_K_M/Q5_K_M, 16K ctx, 6 threads),
max-sustainable (thermal-gated; steps down on thermal status ≥ MODERATE).
Context is capped far below the models' native windows: KV cache, not weights,
is what kills an 8 GB phone at long context.

## Roadmap (honest status)

1. Open-source research — **done v0.1** (`research/RESEARCH.md`)
2. Foundation model selection — **done v0.1** (license-checked; phone benchmark pending)
3. Native inference (llama.cpp v1.2.0 + KleidiAI in APK) — **linked in code v0.2.0; APK compile + phone proof pending CI**
4. Model specialization (QLoRA adapters) — pipeline built, training not run
5. Engineering knowledge (repo intel + RAG) — repo intel done; vector RAG pending
6. Autonomous coding loop — core loop done; on-device tool execution pending
7. DevOps intelligence — generators done; live deployment inspection pending
8. Red/purple-team — scanner + purple workflow done; tool integrations pending
9. Multi-agent orchestration — core done (sequential, evidence-gated)
10. Performance optimization — governor done; measured tuning pending phone data
11. Android application — Compose shell + studios built; APK compile pending CI
12. Testing/deployment — core tests green; release artifacts pending Phase 3/11

## Acceptance mapping

Of the directive's 20 criteria, v0.1 verifiably meets: repo understanding (4),
architecture generation support (9, via Architect + ADR templates), deployment
config generation (10), authorized security assessment (11) + remediation (12),
specialist collaboration in core (13), persistent memory (14), resource
monitoring design + Android telemetry (16), no-root design (17), documented
install/operation for the core (19, partial). Pending phone/CI/GPU proof:
local specialized model execution (1, 2, 3), multi-file changes on-device (5),
compiler-error diagnosis on-device (6), test execution on-device (7), verified
repair on-device (8), measured model benchmarks (15), release build (18),
full verifiable test coverage (20). Nothing in the pending list is claimed.
