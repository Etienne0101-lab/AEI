#include <jni.h>
#include <string>
// AEI native bridge. v0.1 reports linkage honestly; Phase 3 links llama.cpp
// (KleidiAI, arm64-v8a) behind this same interface:
//   loadModel(path, ctx, threads) / generate(prompt, maxTokens) / unload()
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_nativeStatus(JNIEnv* env, jobject) {
    return env->NewStringUTF("llama.cpp not linked in v0.1 (Phase 3)");
}
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_cpuFeatures(JNIEnv* env, jobject) {
    // Runtime feature detection lands with llama.cpp's ggml CPU dispatch.
    return env->NewStringUTF("arm64-v8a (feature probe pending Phase 3)");
}
