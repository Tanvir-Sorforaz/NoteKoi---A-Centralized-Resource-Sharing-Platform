package com.notekoi.app

import android.content.Context
import android.os.Build
import com.notekoi.core.network.BuildConfig as NetworkBuildConfig
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant

/**
 * Lightweight self-hosted crash reporter.
 *
 * Writes the latest uncaught exception synchronously to app-private storage,
 * delegates to the previous default handler, and uploads the saved report on
 * the next app launch to `POST /api/v1/diagnostics/crash` (no third-party SDK).
 */
object CrashReporter {

    private const val CRASH_FILE_NAME = "last_crash.json"
    private const val MAX_STACK_LENGTH = 15_000
    private const val MAX_MESSAGE_LENGTH = 900

    @Volatile
    private var installed = false

    fun install(context: Context) {
        if (installed) return
        installed = true

        val appContext = context.applicationContext
        val previousHandler = Thread.getDefaultUncaughtExceptionHandler()

        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            runCatching { persistCrash(appContext, thread, throwable) }
            previousHandler?.uncaughtException(thread, throwable)
        }
    }

    fun flushPending(context: Context) {
        val appContext = context.applicationContext
        val file = crashFile(appContext)
        if (!file.exists()) return

        Thread({
            runCatching {
                val payload = file.readText()
                if (payload.isBlank()) {
                    file.delete()
                    return@Thread
                }

                val endpoint = "${NetworkBuildConfig.BASE_URL.trimEnd('/')}/api/v1/diagnostics/crash"
                val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10_000
                    readTimeout = 10_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                }
                try {
                    conn.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                    val code = conn.responseCode
                    if (code in 200..299) {
                        file.delete()
                    }
                } finally {
                    conn.disconnect()
                }
            }
        }, "notekoi-crash-upload").apply {
            isDaemon = true
            start()
        }
    }

    private fun persistCrash(context: Context, thread: Thread, throwable: Throwable) {
        val versionName = runCatching {
            context.packageManager.getPackageInfo(context.packageName, 0).versionName
        }.getOrNull() ?: "unknown"

        val json = JSONObject().apply {
            put("platform", "android")
            put("exceptionClass", throwable.javaClass.name.take(200))
            put("message", (throwable.message ?: throwable.javaClass.simpleName).take(MAX_MESSAGE_LENGTH))
            put("stackTrace", throwable.stackTraceToString().take(MAX_STACK_LENGTH))
            put("threadName", thread.name.take(100))
            put("manufacturer", Build.MANUFACTURER.orEmpty().take(80))
            put("deviceModel", Build.MODEL.orEmpty().take(120))
            put("androidVersion", Build.VERSION.RELEASE.orEmpty().take(40))
            put("sdkInt", Build.VERSION.SDK_INT)
            put("appVersion", versionName.take(40))
            put("occurredAt", Instant.now().toString())
        }

        crashFile(context).writeText(json.toString())
    }

    private fun crashFile(context: Context): File = File(context.filesDir, CRASH_FILE_NAME)
}
