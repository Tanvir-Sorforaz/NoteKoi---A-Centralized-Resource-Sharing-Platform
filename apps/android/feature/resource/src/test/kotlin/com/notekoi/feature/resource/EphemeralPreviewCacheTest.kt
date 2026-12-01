package com.notekoi.feature.resource

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import kotlin.io.path.createTempDirectory

class EphemeralPreviewCacheTest {

    @Test
    fun `protected preview files live in protected_preview and are wiped cleanly`() {
        val cacheDir = createTempDirectory("notekoi_cache_test").toFile()
        try {
            val protectedFile = EphemeralPreviewCache.targetFile(
                cacheDir = cacheDir,
                resourceId = "res-1",
                versionNo = 2,
                extension = "pdf",
                isProtected = true,
            )
            protectedFile.writeText("secret")
            assertTrue(protectedFile.exists())
            assertEquals("protected_preview", protectedFile.parentFile?.name)

            EphemeralPreviewCache.wipeProtectedPreviewCache(cacheDir)
            assertFalse(protectedFile.exists())
        } finally {
            cacheDir.deleteRecursively()
        }
    }

    @Test
    fun `cleanupStreamPreviewCache purges expired files and enforces LRU cap`() {
        val cacheDir = createTempDirectory("notekoi_stream_test").toFile()
        try {
            val now = 1_000_000_000L
            val expired = EphemeralPreviewCache.targetFile(cacheDir, "old", 1, "pdf", false).apply {
                writeBytes(ByteArray(100))
                setLastModified(now - 25L * 60L * 60L * 1000L)
            }
            val older = EphemeralPreviewCache.targetFile(cacheDir, "mid", 1, "pdf", false).apply {
                writeBytes(ByteArray(600))
                setLastModified(now - 2_000L)
            }
            val newer = EphemeralPreviewCache.targetFile(cacheDir, "new", 1, "pdf", false).apply {
                writeBytes(ByteArray(600))
                setLastModified(now - 1_000L)
            }

            EphemeralPreviewCache.cleanupStreamPreviewCache(
                cacheDir = cacheDir,
                nowMs = now,
                maxBytes = 800L,
            )

            assertFalse(expired.exists())
            assertFalse(older.exists())
            assertTrue(newer.exists())
        } finally {
            cacheDir.deleteRecursively()
        }
    }
}
