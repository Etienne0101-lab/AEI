package com.etienne.aei

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import java.io.File
import java.security.MessageDigest

object NativeBridge {
    init { System.loadLibrary("aei_native") }
    external fun nativeStatus(): String
    external fun cpuFeatures(): String
    external fun loadModel(path: String, ctxSize: Int, threads: Int): String
    external fun generate(prompt: String, maxTokens: Int, temp: Float): String
    external fun lastStats(): String
    external fun bench(pp: Int, tg: Int): String
    external fun unloadModel()
}

// Resource governor ported from core/models.mjs (reference implementation).
data class Plan(val mode: String, val model: String, val ctx: Int, val threads: Int, val estGb: Double)
fun planFor(mode: String, thermal: Int): Plan {
    val m = if (thermal >= 3 && mode != "battery-saver") "battery-saver" else mode
    return when (m) {
        "battery-saver" -> Plan(m, "Qwen2.5-Coder-1.5B Q4_K_M", 4096, 2, 1.6)
        "high-performance" -> Plan(m, "Qwen2.5-Coder-3B-Instruct Q4_K_M", 16384, 6, 3.2)
        "max-sustainable" -> Plan(m, "Qwen3-4B-Instruct-2507 Q4_K_M", 16384, 8, 3.6)
        else -> Plan("balanced", "Qwen2.5-Coder-3B-Instruct Q4_K_M", 8192, 4, 2.8)
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { AeiApp() } }
    }
}

@Composable
fun AeiApp() {
    val ctx = LocalContext.current
    var studio by remember { mutableStateOf("Command Center") }
    var mode by remember { mutableStateOf("balanced") }
    var modelInfo by remember { mutableStateOf(modelFileInfo(ctx)) }
    var loadInfo by remember { mutableStateOf("Model not loaded.") }
    var prompt by remember { mutableStateOf("Write a Kotlin function that reverses a string.") }
    var output by remember { mutableStateOf("") }
    var stats by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val pickModel = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri != null) modelInfo = importModel(ctx, uri)
    }
    val studios = listOf("Command Center", "Workspace", "Architecture Studio", "DevOps Studio",
        "Security Studio", "Model Laboratory", "Knowledge Center", "Developer Console")
    val thermal = thermalStatus(ctx)
    val plan = planFor(mode, thermal)

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text("APEX Engineering Intelligence", style = MaterialTheme.typography.headlineSmall)
        Text("v0.2.0 · ${Build.MODEL} · Android ${Build.VERSION.RELEASE} · local-first, no network permission · Built with Qwen",
            style = MaterialTheme.typography.bodySmall)
        Spacer(Modifier.height(12.dp))
        LazyColumn(Modifier.weight(1f)) {
            items(studios) { s ->
                FilterChip(selected = studio == s, onClick = { studio = s },
                    label = { Text(s) }, modifier = Modifier.padding(vertical = 2.dp))
            }
            item {
                Spacer(Modifier.height(12.dp))
                Text(studio, style = MaterialTheme.typography.titleMedium)
                when (studio) {
                    "Command Center" -> {
                        Text("Active plan: ${plan.mode} · ${plan.model}")
                        Text("Context ${plan.ctx} · threads ${plan.threads} · est. ${plan.estGb} GB of 8 GB")
                        Text("RAM available: ${availRamGb(ctx)} GB · Battery: ${batteryPct(ctx)}% · Thermal status: $thermal")
                        Text("Native inference: ${NativeBridge.nativeStatus()}")
                        Row {
                            listOf("battery-saver", "balanced", "high-performance").forEach { m ->
                                FilterChip(selected = mode == m, onClick = { mode = m },
                                    label = { Text(m) }, modifier = Modifier.padding(end = 6.dp))
                            }
                        }
                        if (thermal >= 3) Text("Thermal >= MODERATE: governor stepped down to battery-saver.")
                    }
                    "Model Laboratory" -> {
                        Text(modelInfo)
                        Button(onClick = { pickModel.launch(arrayOf("*/*")) }) { Text("Import GGUF model") }
                        Text("Primary: Qwen2.5-Coder-3B-Instruct Q4_K_M (~2.0 GB) — AEI is " +
                            "non-commercial (Built with Qwen). General lane: Qwen3-4B-Instruct-2507. " +
                            "Fast lane: Qwen2.5-Coder-1.5B.")
                        Button(enabled = !busy, onClick = {
                            busy = true
                            Thread { stats = NativeBridge.bench(256, 64); busy = false }.start()
                        }) { Text("Benchmark pp256/tg64 (measured)") }
                        if (stats.isNotEmpty()) Text(stats)
                        Button(enabled = !busy, onClick = {
                            NativeBridge.unloadModel(); loadInfo = "Model unloaded."
                        }) { Text("Unload model") }
                    }
                    "Workspace" -> {
                        Text(loadInfo)
                        Button(enabled = !busy, onClick = {
                            busy = true
                            Thread {
                                val r = NativeBridge.loadModel(modelFile(ctx).absolutePath, plan.ctx, plan.threads)
                                loadInfo = r; busy = false
                            }.start()
                        }) { Text("Load model (${plan.mode}: ctx ${plan.ctx}, ${plan.threads} threads)") }
                        OutlinedTextField(value = prompt, onValueChange = { prompt = it },
                            label = { Text("Engineering prompt") }, modifier = Modifier.fillMaxWidth())
                        Button(enabled = !busy, onClick = {
                            busy = true; output = "Generating on-device…"
                            Thread {
                                val chatml = "<|im_start|>system\nYou are AEI, a senior software engineering intelligence. Answer with working code and brief rationale.<|im_end|>\n<|im_start|>user\n" +
                                    prompt + "<|im_end|>\n<|im_start|>assistant\n"
                                output = NativeBridge.generate(chatml, 512, 0.7f)
                                stats = NativeBridge.lastStats(); busy = false
                            }.start()
                        }) { Text("Generate (offline, llama.cpp)") }
                        if (stats.isNotEmpty()) Text(stats)
                        Text(output)
                    }
                    "Architecture Studio" -> Text("ADR + dependency-graph tooling: core/repo.mjs " +
                        "(cycles, symbols, debt). On-device rendering pending Phase 5/11.")
                    "DevOps Studio" -> Text("Generators proven in core/devops.mjs: Dockerfile, compose " +
                        "(cap_drop, read-only), CI, rollback plan.")
                    "Security Studio" -> Text("Purple-team scanner proven in core/security.mjs. " +
                        "Authorized-scope only; findings carry file:line evidence.")
                    "Knowledge Center" -> Text("Persistent project memory: core/memory.mjs. " +
                        "Vector RAG pending Phase 5.")
                    else -> Text("CPU: ${NativeBridge.cpuFeatures()}\nNative: ${NativeBridge.nativeStatus()}\n" +
                        "Audit log + agent traces land with Phase 6 on-device execution.")
                }
            }
        }
    }
}

fun thermalStatus(ctx: Context): Int =
    (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).currentThermalStatus
fun availRamGb(ctx: Context): String {
    val mi = ActivityManager.MemoryInfo()
    (ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(mi)
    return "%.1f".format(mi.availMem / 1e9)
}
fun batteryPct(ctx: Context): Int =
    (ctx.getSystemService(Context.BATTERY_SERVICE) as BatteryManager)
        .getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
fun modelFile(ctx: Context) = File(ctx.filesDir, "model.gguf")
fun modelFileInfo(ctx: Context): String {
    val f = modelFile(ctx)
    return if (f.exists()) "Model on device: %.2f GB".format(f.length() / 1e9)
           else "No model imported yet."
}
fun importModel(ctx: Context, uri: Uri): String {
    val dest = modelFile(ctx)
    val digest = MessageDigest.getInstance("SHA-256")
    ctx.contentResolver.openInputStream(uri)?.use { input ->
        dest.outputStream().use { out ->
            val buf = ByteArray(1 shl 20)
            while (true) { val n = input.read(buf); if (n <= 0) break
                digest.update(buf, 0, n); out.write(buf, 0, n) }
        }
    } ?: return "Import failed: could not open selected file."
    val sha = digest.digest().joinToString("") { "%02x".format(it) }
    return "Imported %.2f GB · SHA-256 ${sha.take(16)}…".format(dest.length() / 1e9)
}
