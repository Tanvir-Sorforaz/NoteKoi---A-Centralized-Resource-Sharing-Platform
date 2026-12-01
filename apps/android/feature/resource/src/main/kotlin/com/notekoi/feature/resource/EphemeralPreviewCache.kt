package com.notekoi.feature.resource

import okhttp3.ResponseBody
import java.io.File
import java.io.FileOutputStream

object EphemeralPreviewCache {
    const val STREAM_PREVIEW_DIR = "stream_preview"
    const val PROTECTED_PREVIEW_DIR = "protected_preview"
    private const val MAX_CACHE_BYTES = 50L * 1024L * 1024L
    private const val MAX_AGE_MS = 24L * 60L * 60L * 1000L

    fun streamPreviewDir(cacheDir: File): File =
        File(cacheDir, STREAM_PREVIEW_DIR).apply { mkdirs() }

    fun protectedPreviewDir(cacheDir: File): File =
        File(cacheDir, PROTECTED_PREVIEW_DIR).apply { mkdirs() }

    fun targetFile(
        cacheDir: File,
        resourceId: String,
        versionNo: Int,
        extension: String,
        isProtected: Boolean,
    ): File {
        val dir = if (isProtected) protectedPreviewDir(cacheDir) else streamPreviewDir(cacheDir)
        val safeExt = extension.trimStart('.').ifBlank { "bin" }
        return File(dir, "${resourceId}_v${versionNo}.$safeExt")
    }

    fun wipeProtectedPreviewCache(cacheDir: File) {
        File(cacheDir, PROTECTED_PREVIEW_DIR).deleteRecursively()
    }

    fun cleanupStreamPreviewCache(
        cacheDir: File,
        nowMs: Long = System.currentTimeMillis(),
        maxBytes: Long = MAX_CACHE_BYTES,
        maxAgeMs: Long = MAX_AGE_MS,
    ) {
        val dir = File(cacheDir, STREAM_PREVIEW_DIR)
        if (!dir.exists() || !dir.isDirectory) return
        val files = dir.listFiles()?.filter { it.isFile }.orEmpty()

        // 1. Purge expired files
        val remaining = mutableListOf<File>()
        for (file in files) {
            if (nowMs - file.lastModified() > maxAgeMs) {
                file.delete()
            } else {
                remaining.add(file)
            }
        }

        // 2. Enforce LRU size cap
        var totalSize = remaining.sumOf { it.length() }
        if (totalSize > maxBytes) {
            val sortedOldestFirst = remaining.sortedBy { it.lastModified() }
            for (file in sortedOldestFirst) {
                if (totalSize <= maxBytes) break
                val len = file.length()
                if (file.delete()) {
                    totalSize -= len
                }
            }
        }
    }

    fun copyStreamWithProgress(
        body: ResponseBody,
        target: File,
        onProgress: (Float?) -> Unit,
    ) {
        val totalBytes = body.contentLength()
        val buffer = ByteArray(8192)
        var bytesCopied = 0L
        target.parentFile?.mkdirs()
        body.byteStream().use { input ->
            FileOutputStream(target).use { output ->
                while (true) {
                    val read = input.read(buffer)
                    if (read == -1) break
                    output.write(buffer, 0, read)
                    bytesCopied += read
                    if (totalBytes > 0L) {
                        onProgress((bytesCopied.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f))
                    } else {
                        onProgress(null)
                    }
                }
                output.flush()
            }
        }
    }
}
