// AEI native inference bridge — llama.cpp v1.2.0 (pinned, KleidiAI on arm64).
// One model resident at a time; generation is stateless per request (KV cache
// cleared, caller supplies the full ChatML prompt). Stats are measured, never
// estimated: lastStats() reports real prompt/generation tokens and seconds.
#include <jni.h>
#include <android/log.h>
#include <chrono>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>
#include "llama.h"

#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, "AEI", __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, "AEI", __VA_ARGS__)

namespace {
std::mutex g_mu;
llama_model* g_model = nullptr;
llama_context* g_ctx = nullptr;
bool g_backend_init = false;
std::string g_stats = "no generation yet";
std::string g_model_desc = "none";

void ensure_backend() {
    if (!g_backend_init) {
        llama_log_set([](ggml_log_level level, const char* text, void*) {
            if (level >= GGML_LOG_LEVEL_WARN) LOGE("%s", text);
        }, nullptr);
        llama_backend_init();
        g_backend_init = true;
    }
}
void unload_locked() {
    if (g_ctx) { llama_free(g_ctx); g_ctx = nullptr; }
    if (g_model) { llama_model_free(g_model); g_model = nullptr; }
    g_model_desc = "none";
}
jstring to_jstring(JNIEnv* env, const std::string& s) { return env->NewStringUTF(s.c_str()); }
std::string from_jstring(JNIEnv* env, jstring s) {
    const char* c = env->GetStringUTFChars(s, nullptr);
    std::string out = c ? c : "";
    if (c) env->ReleaseStringUTFChars(s, c);
    return out;
}
// Decode tokens in n_batch chunks at sequential positions; logits on last only.
bool decode_tokens(const std::vector<llama_token>& tokens, int32_t start_pos, int32_t n_batch) {
    llama_batch_ext* batch = llama_batch_ext_init(g_ctx);
    if (!batch) return false;
    bool ok = true;
    for (size_t off = 0; off < tokens.size() && ok; off += (size_t)n_batch) {
        llama_batch_ext_clear(batch);
        size_t chunk = std::min(tokens.size() - off, (size_t)n_batch);
        for (size_t i = 0; i < chunk; i++) {
            int32_t idx = llama_batch_ext_add_token(batch, 0, tokens[off + i]);
            if (idx < 0) { ok = false; break; }
            llama_pos pos = start_pos + (int32_t)(off + i);
            llama_batch_ext_set_pos(batch, idx, &pos);
            llama_batch_ext_set_output_logits(batch, idx, off + i == tokens.size() - 1);
        }
        if (ok && llama_process(g_ctx, LLAMA_PROCESS_TYPE_DECODE, batch) != 0) ok = false;
    }
    llama_batch_ext_free(batch);
    return ok;
}
}  // namespace

extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_nativeStatus(JNIEnv* env, jobject) {
    std::lock_guard<std::mutex> lock(g_mu);
    return to_jstring(env, std::string("llama.cpp v1.2.0 linked (KleidiAI arm64) · model: ") + g_model_desc);
}
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_cpuFeatures(JNIEnv* env, jobject) {
    ensure_backend();
    const char* info = llama_print_system_info();
    return to_jstring(env, info ? info : "unknown");
}
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_loadModel(JNIEnv* env, jobject, jstring jpath, jint ctx_size, jint threads) {
    std::lock_guard<std::mutex> lock(g_mu);
    ensure_backend();
    unload_locked();
    std::string path = from_jstring(env, jpath);
    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;  // CPU only: Exynos, no GPU offload claim
    g_model = llama_model_load_from_file(path.c_str(), mp);
    if (!g_model) return to_jstring(env, "ERROR: llama_model_load_from_file failed (bad GGUF or out of memory)");
    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = (uint32_t)ctx_size;
    cp.n_batch = 512;
    cp.n_ubatch = 512;
    cp.n_threads = threads;
    cp.n_threads_batch = threads;
    g_ctx = llama_init_from_model(g_model, cp);
    if (!g_ctx) { unload_locked(); return to_jstring(env, "ERROR: llama_init_from_model failed (context/OOM)"); }
    char buf[256] = {0};
    llama_model_desc(g_model, buf, sizeof(buf));
    g_model_desc = std::string(buf) + " · ctx " + std::to_string(llama_n_ctx(g_ctx)) +
                   " · params " + std::to_string(llama_model_n_params(g_model) / 1000000) + "M";
    LOGI("loaded %s", g_model_desc.c_str());
    return to_jstring(env, g_model_desc);
}
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_generate(JNIEnv* env, jobject, jstring jprompt, jint max_tokens, jfloat temp) {
    std::lock_guard<std::mutex> lock(g_mu);
    if (!g_model || !g_ctx) return to_jstring(env, "ERROR: no model loaded");
    std::string prompt = from_jstring(env, jprompt);
    const llama_vocab* vocab = llama_model_get_vocab(g_model);
    int32_t n_needed = llama_tokenize(vocab, prompt.c_str(), (int32_t)prompt.size(),
                                      nullptr, 0, false, true);
    if (n_needed == INT32_MIN) return to_jstring(env, "ERROR: tokenize overflow");
    std::vector<llama_token> tokens(std::abs(n_needed));
    int32_t n_prompt = llama_tokenize(vocab, prompt.c_str(), (int32_t)prompt.size(),
                                      tokens.data(), (int32_t)tokens.size(), false, true);
    if (n_prompt < 0) return to_jstring(env, "ERROR: tokenize failed");
    tokens.resize(n_prompt);
    if (n_prompt + max_tokens > (int32_t)llama_n_ctx(g_ctx))
        return to_jstring(env, "ERROR: prompt + max_tokens exceeds context; shorten prompt or raise ctx");

    llama_memory_clear(llama_get_memory(g_ctx), false);
    auto t0 = std::chrono::steady_clock::now();
    if (!decode_tokens(tokens, 0, 512)) return to_jstring(env, "ERROR: prompt decode failed");
    auto t1 = std::chrono::steady_clock::now();

    llama_sampler* smpl = llama_sampler_chain_init(llama_sampler_chain_default_params());
    if (temp <= 0.0f) {
        llama_sampler_chain_add(smpl, llama_sampler_init_greedy());
    } else {
        llama_sampler_chain_add(smpl, llama_sampler_init_top_k(40));
        llama_sampler_chain_add(smpl, llama_sampler_init_top_p(0.9f, 1));
        llama_sampler_chain_add(smpl, llama_sampler_init_temp(temp));
        llama_sampler_chain_add(smpl, llama_sampler_init_dist(42));
    }
    std::string out;
    int32_t pos = n_prompt;
    int32_t generated = 0;
    for (int32_t i = 0; i < max_tokens; i++) {
        llama_token id = llama_sampler_sample(smpl, g_ctx, -1);
        llama_sampler_accept(smpl, id);
        if (llama_vocab_is_eog(vocab, id)) break;
        char piece[256];
        int32_t n = llama_token_to_piece(vocab, id, piece, sizeof(piece), 0, false);
        if (n > 0) out.append(piece, n);
        generated++;
        if (!decode_tokens({id}, pos++, 512)) { out += "\n[decode error]"; break; }
    }
    auto t2 = std::chrono::steady_clock::now();
    llama_sampler_free(smpl);
    double pp_s = std::chrono::duration<double>(t1 - t0).count();
    double tg_s = std::chrono::duration<double>(t2 - t1).count();
    char stats[256];
    snprintf(stats, sizeof(stats),
             "prompt %d tok in %.2fs (%.1f t/s) · generated %d tok in %.2fs (%.1f t/s)",
             n_prompt, pp_s, pp_s > 0 ? n_prompt / pp_s : 0.0,
             generated, tg_s, tg_s > 0 ? generated / tg_s : 0.0);
    g_stats = stats;
    LOGI("%s", stats);
    return to_jstring(env, out);
}
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_lastStats(JNIEnv* env, jobject) {
    std::lock_guard<std::mutex> lock(g_mu);
    return to_jstring(env, g_stats);
}
extern "C" JNIEXPORT jstring JNICALL
Java_com_etienne_aei_NativeBridge_bench(JNIEnv* env, jobject, jint pp, jint tg) {
    std::lock_guard<std::mutex> lock(g_mu);
    if (!g_model || !g_ctx) return to_jstring(env, "ERROR: no model loaded");
    // Prompt-processing + generation throughput with token 0, as upstream bench.
    llama_memory_clear(llama_get_memory(g_ctx), false);
    std::vector<llama_token> prompt(pp, 0);
    auto t0 = std::chrono::steady_clock::now();
    if (!decode_tokens(prompt, 0, 512)) return to_jstring(env, "ERROR: bench pp decode failed");
    auto t1 = std::chrono::steady_clock::now();
    for (int32_t i = 0; i < tg; i++)
        if (!decode_tokens({0}, pp + i, 512)) return to_jstring(env, "ERROR: bench tg decode failed");
    auto t2 = std::chrono::steady_clock::now();
    double pp_s = std::chrono::duration<double>(t1 - t0).count();
    double tg_s = std::chrono::duration<double>(t2 - t1).count();
    char buf[256];
    snprintf(buf, sizeof(buf), "pp%d %.1f t/s · tg%d %.1f t/s (measured on device)",
             pp, pp_s > 0 ? pp / pp_s : 0.0, tg, tg_s > 0 ? tg / tg_s : 0.0);
    g_stats = buf;
    return to_jstring(env, buf);
}
extern "C" JNIEXPORT void JNICALL
Java_com_etienne_aei_NativeBridge_unloadModel(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(g_mu);
    unload_locked();
}
