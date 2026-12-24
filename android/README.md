# AEI Android

Kotlin + Jetpack Compose + JNI (C++17), arm64-v8a only, minSdk 28, no root.
v0.1 has **no INTERNET permission** — local-first by construction; model and
project access is Storage Access Framework only.

Build: GitHub Actions (`../github-workflows/aei-android-build.yml` — Stephen
pastes it into `.github/workflows/`). This VM has no JDK/Android SDK and local
Gradle builds cannot complete in the sandbox, so CI is the first compile proof,
exactly as with ATMA Operator. Do not claim an APK exists until that run is green.

Native inference (Phase 3, v0.2.0): llama.cpp **v1.2.0** is fetched pinned at
build time (CMake FetchContent) and statically linked with KleidiAI
(`GGML_CPU_KLEIDIAI=ON`, `GGML_NATIVE=OFF`, `GGML_OPENMP=OFF`,
`GGML_LLAMAFILE=OFF`, `LLAMA_OPENSSL=OFF`), arm64-v8a. JNI: loadModel /
generate (ChatML, sampler chain) / bench / unloadModel, with measured
prompt+generation t/s in lastStats(). The bridge host-compiles against the
pinned headers; APK compile + on-device proof await CI + Stephen's phone.
Built with Qwen (AEI is non-commercial; primary model Qwen2.5-Coder-3B).
