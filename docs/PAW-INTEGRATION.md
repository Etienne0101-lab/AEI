# AEI × PAW Integration

PAW (Pocket AI Workstation, github.com/Etienne0101-lab/PAW) is AEI's
on-device home. Integrated 2026-12-24 in PAW v1.13.0. Built with Qwen;
AEI is non-commercial.

## What lives where

| Capability | AEI repo | PAW |
|---|---|---|
| Primary model Qwen2.5-Coder-3B Q4_K_M | registry + governor (`core/models.mjs`) | catalog download, load, chat, measured t/s |
| 11 specialists | `core/agents.mjs` loop | Agent Studio presets (merged into existing installs) |
| Purple-team scan | `core/security.mjs` | `core/Aei.kt` port; Forge → purple-scan open file |
| DevOps generators | `core/devops.mjs` | `Aei.dockerfile()` / `Aei.compose()` |
| Training | QLoRA pipeline (`training/`, external GPU) | TrainLab on-device: norms-tune Coder-3B on AEI seed + KB; F32 lab model for wider SFT |
| Native inference | llama.cpp v1.2.0 + KleidiAI in AEI APK (Phase 3) | PAW's embedded llama.cpp engine (pinned b5740, KleidiAI opt-in) |
| Local API | OpenAI-compatible localhost (`core/server.mjs`) | PAW Developer API, same contract |

## Train-and-use loop

1. In PAW: download Coder-3B, load, use AEI specialists in Chat/Forge.
2. Grow data: Distill, teacher topics, KB imports, chat history.
3. On-device: Forge → "Train AEI (norms)" or Training corpus "AEI seed + KB".
   Result GGUF lands in Models; ABBA against base, keep the base.
4. Deeper: external QLoRA from this repo's `training/`, export GGUF Q4_K_M,
   import into PAW. Adopt only on held-out benchmark wins.

## Honest limits

Norms tuning is modest adaptation. Wider on-device SFT needs an F32 base
that fits the phone (SmolLM2-360M F32); a 3B F32 base does not. Full AEI
specialization remains an external-GPU job whose artifact PAW consumes.
