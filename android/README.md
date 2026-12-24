# AEI Android

Kotlin + Jetpack Compose + JNI (C++17), arm64-v8a only, minSdk 28, no root.
v0.1 has **no INTERNET permission** — local-first by construction; model and
project access is Storage Access Framework only.

Build: GitHub Actions (`../github-workflows/aei-android-build.yml` — Stephen
pastes it into `.github/workflows/`). This VM has no JDK/Android SDK and local
Gradle builds cannot complete in the sandbox, so CI is the first compile proof,
exactly as with ATMA Operator. Do not claim an APK exists until that run is green.

Native inference: `NativeBridge.nativeStatus()` honestly reports
"llama.cpp not linked in v0.1 (Phase 3)". Phase 3 adds llama.cpp as a CMake
subdirectory with `-DGGML_CPU_KLEIDIAI=ON -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF
-DGGML_LLAMAFILE=OFF`, arm64-v8a, android-28 platform.
