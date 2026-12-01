package com.notekoi.core.database

import android.content.Context
import com.google.crypto.tink.StreamingAead
import com.google.crypto.tink.integration.android.AndroidKeysetManager
import com.google.crypto.tink.streamingaead.StreamingAeadConfig
import com.google.crypto.tink.streamingaead.StreamingAeadKeyTemplates
import com.notekoi.core.auth.ProtectedVaultWiper
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class ProtectedFileVault @Inject constructor(
    @ApplicationContext private val context: Context,
    private val downloadedFileDao: DownloadedFileDao,
    private val readingProgressDao: ReadingProgressDao,
) : ProtectedVaultWiper {

    private val vaultDir: File by lazy {
        File(context.filesDir, "protected_offline").apply { mkdirs() }
    }

    private val streamingAead: StreamingAead by lazy {
        StreamingAeadConfig.register()
        AndroidKeysetManager.Builder()
            .withSharedPref(context, "notekoi_protected_keyset", "notekoi_protected_keyset_prefs")
            .withKeyTemplate(StreamingAeadKeyTemplates.AES256_GCM_HKDF_4KB)
            .withMasterKeyUri("android-keystore://notekoi_protected_master_key")
            .build()
            .keysetHandle
            .getPrimitive(StreamingAead::class.java)
    }

    suspend fun saveEncrypted(
        resourceId: String,
        versionNo: Int,
        inputStream: InputStream,
    ): File = withContext(Dispatchers.IO) {
        val target = File(vaultDir, "${resourceId}_v${versionNo}.enc")
        val associatedData = "$resourceId:v$versionNo".toByteArray(Charsets.UTF_8)
        FileOutputStream(target).use { rawOut ->
            streamingAead.newEncryptingStream(rawOut, associatedData).use { encOut ->
                inputStream.copyTo(encOut)
            }
        }
        target
    }

    suspend fun openDecryptedStream(
        resourceId: String,
        versionNo: Int,
        encryptedPath: String,
    ): InputStream = withContext(Dispatchers.IO) {
        val file = File(encryptedPath)
        val associatedData = "$resourceId:v$versionNo".toByteArray(Charsets.UTF_8)
        streamingAead.newDecryptingStream(FileInputStream(file), associatedData)
    }

    override suspend fun wipeProtectedFiles() = withContext(Dispatchers.IO) {
        vaultDir.listFiles()?.forEach { it.delete() }
        downloadedFileDao.deleteAllProtected()
        readingProgressDao.deleteAllProtected()
    }
}
