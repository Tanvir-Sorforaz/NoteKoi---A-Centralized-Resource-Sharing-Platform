package com.notekoi.feature.resource

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import androidx.core.content.FileProvider
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.database.DownloadedFileDao
import com.notekoi.core.database.DownloadedFileEntity
import com.notekoi.core.database.ProtectedFileVault
import com.notekoi.core.database.ReadingProgressDao
import com.notekoi.core.database.ReadingProgressEntity
import com.notekoi.core.model.CreatePromotionRequestBody
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.FolderItem
import com.notekoi.core.model.ResourceDetail
import com.notekoi.core.model.ResourceStatsResponse
import com.notekoi.core.model.UserRoleType
import com.notekoi.core.model.UserType
import com.notekoi.core.network.ApiErrorMapper
import com.notekoi.core.network.CompleteUploadRequest
import com.notekoi.core.network.EditResourceRequest
import com.notekoi.core.network.FileReportRequest
import com.notekoi.core.network.InitUploadRequest
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.PublishResourceRequest
import com.notekoi.core.network.ReasonRequest
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.TimeUnit
import javax.inject.Inject

data class ExternalFileOpen(
    val uri: Uri,
    val mimeType: String,
)

data class ResourceDetailUiState(
    val detail: ResourceDetail? = null,
    val offlineFile: DownloadedFileEntity? = null,
    val stats: ResourceStatsResponse? = null,
    val folders: List<FolderItem> = emptyList(),
    val availableSessions: List<EntityRef> = emptyList(),
    val isOfflineSaved: Boolean = false,
    val isOutdatedOffline: Boolean = false,
    val isOwner: Boolean = false,
    val isTeacher: Boolean = false,
    val isCr: Boolean = false,
    val isAdmin: Boolean = false,
    val canUsePersonalFolders: Boolean = false,
    val isPromotionRequestSheetOpen: Boolean = false,
    val isPromotionRequested: Boolean = false,
    val userEmail: String = "",
    val isLoading: Boolean = false,
    val isDownloading: Boolean = false,
    val isActionLoading: Boolean = false,
    val errorMessage: String? = null,
    val statusMessage: String? = null,
    val previewPages: List<Bitmap> = emptyList(),
    val previewProtected: Boolean = false,
    val previewTitle: String = "",
    val previewCourseCode: String = "",
    val previewVersionNo: Int = 1,
    val externalOpenRequest: ExternalFileOpen? = null,
    val isStatsExpanded: Boolean = false,
    val selectedVersionNo: Int? = null,
    val isEditMetadataVisible: Boolean = false,
    val isUploadVersionVisible: Boolean = false,
    val isPublishGrantsVisible: Boolean = false,
    val isDeleteDialogVisible: Boolean = false,
    val isReportDialogVisible: Boolean = false,
)

@HiltViewModel
class ResourceDetailViewModel @Inject constructor(
    @ApplicationContext private val context: Context,
    private val api: NoteKoiApi,
    private val sessionManager: SessionManager,
    private val downloadedFileDao: DownloadedFileDao,
    private val readingProgressDao: ReadingProgressDao,
    private val protectedFileVault: ProtectedFileVault,
) : ViewModel() {

    private val _uiState = MutableStateFlow(ResourceDetailUiState())
    val uiState: StateFlow<ResourceDetailUiState> = _uiState.asStateFlow()

    fun load(resourceId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            val existingOffline = downloadedFileDao.getById(resourceId)
            val currentUser = (sessionManager.state.value as? SessionState.Authenticated)?.user

            val isTeacherUser = currentUser?.type == UserType.TEACHER
            val isPlatformAdminUser = currentUser?.type == UserType.PLATFORM_ADMIN ||
                currentUser?.roles?.any { it.role == UserRoleType.PLATFORM_ADMIN } == true
            val canFolders = isTeacherUser || isPlatformAdminUser

            val foldersResult = if (canFolders) {
                runCatching { api.listFolders().data }.getOrDefault(emptyList())
            } else {
                emptyList()
            }

            runCatching { api.getResource(resourceId).data }
                .onSuccess { detail ->
                    val isOwner = currentUser != null && currentUser.id == detail.uploader.id
                    val isTeacher = isTeacherUser
                    val isCr = currentUser?.roles?.any { it.role == UserRoleType.CR || it.role == UserRoleType.CO_CR } == true
                    val isAdmin = currentUser?.roles?.any {
                        it.role == UserRoleType.SUB_ADMIN || it.role == UserRoleType.PLATFORM_ADMIN
                    } == true || currentUser?.type == UserType.PLATFORM_ADMIN

                    val canSeeStats = isOwner || isAdmin
                    val stats = if (canSeeStats) {
                        runCatching { api.getResourceStats(resourceId).data }.getOrNull()
                    } else null

                    val latestVersionNo = detail.versions.maxOfOrNull { it.versionNo } ?: 1
                    val isOutdated = existingOffline != null && existingOffline.versionNo < latestVersionNo

                    if (existingOffline != null) {
                        downloadedFileDao.updateLatestKnownVersion(resourceId, latestVersionNo)
                    }

                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            detail = detail,
                            offlineFile = existingOffline,
                            stats = stats,
                            folders = foldersResult,
                            isOfflineSaved = existingOffline != null,
                            isOutdatedOffline = isOutdated,
                            isOwner = isOwner,
                            isTeacher = isTeacher,
                            isCr = isCr,
                            isAdmin = isAdmin,
                            canUsePersonalFolders = canFolders,
                            userEmail = currentUser?.email ?: "",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            offlineFile = existingOffline,
                            folders = foldersResult,
                            canUsePersonalFolders = canFolders,
                            errorMessage = if (existingOffline != null) null else mapped.message,
                            isOfflineSaved = existingOffline != null,
                            userEmail = currentUser?.email ?: "",
                        )
                    }
                }
        }
    }

    fun loadSessions() {
        viewModelScope.launch {
            val sessions = runCatching { api.listSessions().data }.getOrDefault(emptyList())
            _uiState.update { it.copy(availableSessions = sessions) }
        }
    }

    fun openPromotionRequestSheet(open: Boolean) {
        _uiState.update { it.copy(isPromotionRequestSheetOpen = open) }
    }

    fun createPromotionRequest(note: String? = null) {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, errorMessage = null) }
            runCatching { api.createPromotionRequest(detail.id, CreatePromotionRequestBody(note)) }
                .onSuccess {
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            isPromotionRequestSheetOpen = false,
                            isPromotionRequested = true,
                            statusMessage = "Platform share request submitted to instructor!",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    val already = mapped.message.contains("already", ignoreCase = true)
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            isPromotionRequested = already,
                            errorMessage = mapped.message,
                        )
                    }
                }
        }
    }

    fun saveOffline(resourceId: String, targetVersionNo: Int? = null) {
        val detail = _uiState.value.detail ?: return
        val activeVersion = if (targetVersionNo != null) {
            detail.versions.find { it.versionNo == targetVersionNo }
        } else {
            detail.versions.firstOrNull { it.id == detail.currentVersionId } ?: detail.versions.lastOrNull()
        }
        val versionNo = activeVersion?.versionNo ?: targetVersionNo ?: 1
        val mimeType = activeVersion?.mimeType ?: "application/pdf"

        viewModelScope.launch {
            _uiState.update { it.copy(isDownloading = true, statusMessage = null, errorMessage = null) }
            runCatching {
                val resp = api.downloadResource(resourceId, versionNo = versionNo, intent = "offline")
                if (!resp.isSuccessful || resp.body() == null) {
                    throw IllegalStateException("Download failed (${resp.code()})")
                }
                val body = resp.body()!!
                if (detail.isProtected) {
                    val encFile = body.byteStream().use { stream ->
                        protectedFileVault.saveEncrypted(resourceId, versionNo, stream)
                    }
                    val entity = DownloadedFileEntity(
                        resourceId = resourceId,
                        title = detail.title,
                        courseName = detail.course.name,
                        mimeType = mimeType,
                        sizeBytes = activeVersion?.sizeBytes ?: encFile.length(),
                        versionNo = versionNo,
                        latestKnownVersionNo = detail.versions.maxOfOrNull { it.versionNo } ?: versionNo,
                        isProtected = true,
                        encryptedPath = encFile.absolutePath,
                        savedAtEpochMs = System.currentTimeMillis(),
                    )
                    downloadedFileDao.upsert(entity)
                    entity
                } else {
                    val uriString = withContext(Dispatchers.IO) {
                        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
                            val values = ContentValues().apply {
                                put(MediaStore.Downloads.DISPLAY_NAME, "${detail.title}_v$versionNo")
                                put(MediaStore.Downloads.MIME_TYPE, mimeType)
                                put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/NoteKoi")
                            }
                            val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                                ?: error("Cannot create MediaStore entry")
                            context.contentResolver.openOutputStream(uri)?.use { out ->
                                body.byteStream().use { it.copyTo(out) }
                            }
                            uri.toString()
                        } else {
                            @Suppress("DEPRECATION")
                            val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "NoteKoi").apply { mkdirs() }
                            val target = File(dir, "${detail.title}_v$versionNo")
                            FileOutputStream(target).use { out -> body.byteStream().use { it.copyTo(out) } }
                            Uri.fromFile(target).toString()
                        }
                    }
                    val entity = DownloadedFileEntity(
                        resourceId = resourceId,
                        title = detail.title,
                        courseName = detail.course.name,
                        mimeType = mimeType,
                        sizeBytes = activeVersion?.sizeBytes ?: 0L,
                        versionNo = versionNo,
                        latestKnownVersionNo = detail.versions.maxOfOrNull { it.versionNo } ?: versionNo,
                        isProtected = false,
                        mediaStoreUri = uriString,
                        savedAtEpochMs = System.currentTimeMillis(),
                    )
                    downloadedFileDao.upsert(entity)
                    entity
                }
            }
                .onSuccess { entity ->
                    _uiState.update {
                        it.copy(
                            isDownloading = false,
                            isOfflineSaved = true,
                            isOutdatedOffline = false,
                            offlineFile = entity,
                            statusMessage = if (detail.isProtected) "Saved encrypted to Protected Vault" else "Saved to Downloads/NoteKoi",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(isDownloading = false, errorMessage = mapped.message) }
                }
        }
    }

    fun openPreview(resourceId: String, targetVersionNo: Int? = null) {
        viewModelScope.launch {
            _uiState.update { it.copy(isDownloading = true, errorMessage = null) }
            runCatching {
                val offline = downloadedFileDao.getById(resourceId)
                val encPath = offline?.encryptedPath
                val mediaUri = offline?.mediaStoreUri
                val isMatchingVersion = targetVersionNo == null || offline?.versionNo == targetVersionNo

                if (offline != null && isMatchingVersion && offline.isProtected && encPath != null) {
                    val stream = protectedFileVault.openDecryptedStream(resourceId, offline.versionNo, encPath)
                    val bitmaps = renderFromStream(stream, offline.mimeType)
                    PreviewResult(bitmaps, true, offline.title, offline.courseName, offline.mimeType, offline.versionNo, null)
                } else if (offline != null && isMatchingVersion && !offline.isProtected && mediaUri != null) {
                    if (!isInAppRenderable(offline.mimeType)) {
                        val extUri = copyToOfficePreviewUri(
                            resourceId = resourceId,
                            versionNo = offline.versionNo,
                            mimeType = offline.mimeType,
                            input = context.contentResolver.openInputStream(Uri.parse(mediaUri))
                                ?: error("Cannot open saved offline file"),
                        )
                        PreviewResult(emptyList(), false, offline.title, offline.courseName, offline.mimeType, offline.versionNo, extUri)
                    } else {
                        val stream = context.contentResolver.openInputStream(Uri.parse(mediaUri))
                            ?: error("Cannot open saved offline file")
                        val bitmaps = renderFromStream(stream, offline.mimeType)
                        PreviewResult(bitmaps, false, offline.title, offline.courseName, offline.mimeType, offline.versionNo, null)
                    }
                } else {
                    val detail = _uiState.value.detail ?: api.getResource(resourceId).data
                    val activeVersion = if (targetVersionNo != null) {
                        detail.versions.find { it.versionNo == targetVersionNo }
                    } else {
                        detail.versions.firstOrNull { it.id == detail.currentVersionId } ?: detail.versions.lastOrNull()
                    }
                    val versionNo = activeVersion?.versionNo ?: targetVersionNo ?: 1
                    val mimeType = activeVersion?.mimeType ?: "application/pdf"

                    val resp = api.downloadResource(resourceId, versionNo = versionNo, intent = "preview")
                    if (!resp.isSuccessful || resp.body() == null) {
                        throw IllegalStateException("Preview failed (${resp.code()})")
                    }
                    val stream = resp.body()!!.byteStream()
                    if (!isInAppRenderable(mimeType)) {
                        if (detail.isProtected) {
                            error("Protected resources can only be viewed inside NoteKoi")
                        }
                        val extUri = copyToOfficePreviewUri(resourceId, versionNo, mimeType, stream)
                        PreviewResult(emptyList(), false, detail.title, detail.course.name, mimeType, versionNo, extUri)
                    } else {
                        val bitmaps = renderFromStream(stream, mimeType)
                        PreviewResult(bitmaps, detail.isProtected, detail.title, detail.course.name, mimeType, versionNo, null)
                    }
                }
            }
                .onSuccess { result ->
                    viewModelScope.launch {
                        readingProgressDao.upsert(
                            ReadingProgressEntity(
                                resourceId = resourceId,
                                title = result.title,
                                courseName = result.courseName,
                                mimeType = result.mimeType,
                                isProtected = result.isProtected,
                                lastPage = 0,
                                totalPages = result.bitmaps.size.coerceAtLeast(1),
                                lastOpenedEpochMs = System.currentTimeMillis(),
                            ),
                        )
                    }
                    _uiState.update {
                        it.copy(
                            isDownloading = false,
                            previewPages = result.bitmaps,
                            previewProtected = result.isProtected,
                            previewTitle = result.title,
                            previewCourseCode = result.courseName,
                            previewVersionNo = result.versionNo,
                            externalOpenRequest = result.externalUri?.let { uri -> ExternalFileOpen(uri, result.mimeType) },
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(isDownloading = false, errorMessage = mapped.message) }
                }
        }
    }

    fun editMetadata(
        title: String,
        description: String?,
        tags: List<String>,
        resourceType: String,
        folderId: String?,
        isProtected: Boolean,
    ) {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            runCatching {
                api.editResource(
                    id = detail.id,
                    body = EditResourceRequest(
                        title = title.trim().takeIf { it.isNotEmpty() },
                        description = description?.trim(),
                        tags = tags,
                        resourceType = resourceType,
                        folderId = folderId,
                        isProtected = isProtected,
                    ),
                ).data
            }
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            detail = updated,
                            isEditMetadataVisible = false,
                            statusMessage = "Resource metadata updated",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            errorMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun uploadNewVersion(uri: Uri, fileName: String, mimeType: String) {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            runCatching {
                val token = api.uploadToken().data.token
                val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: error("Cannot read selected file")
                val fileSize = bytes.size.toLong()

                val initResp = api.initUpload(
                    "Bearer $token",
                    InitUploadRequest(
                        fileName = fileName,
                        mimeType = mimeType,
                        sizeBytes = fileSize,
                        isProtected = detail.isProtected,
                        resourceId = detail.id,
                    ),
                ).data

                val sessionUri = initResp.sessionUri
                if (initResp.mode == "DIRECT_DRIVE" && !sessionUri.isNullOrBlank()) {
                    val driveFileId = uploadToDriveInChunks(
                        sessionUri = sessionUri,
                        bytes = bytes,
                        mimeType = mimeType,
                    )
                    api.completeUpload(
                        "Bearer $token",
                        CompleteUploadRequest(
                            uploadSessionId = initResp.uploadSessionId,
                            driveFileId = driveFileId,
                        ),
                    ).data
                } else {
                    val fileBody = bytes.toRequestBody(mimeType.toMediaType())
                    val filePart = MultipartBody.Part.createFormData("file", fileName, fileBody)
                    api.uploadResourceVersion("Bearer $token", detail.id, filePart).data
                }
            }
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            detail = updated,
                            isUploadVersionVisible = false,
                            statusMessage = if (_uiState.value.isTeacher || _uiState.value.isCr) {
                                "New version v${updated.versions.maxOfOrNull { v -> v.versionNo } ?: 1} published"
                            } else {
                                "New version submitted for CR review"
                            },
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            errorMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    private fun uploadToDriveInChunks(
        sessionUri: String,
        bytes: ByteArray,
        mimeType: String,
    ): String {
        val client = OkHttpClient.Builder()
            .connectTimeout(60, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .build()

        val totalSize = bytes.size.toLong()
        val chunkSize = 4 * 1024 * 1024 // 4 MiB
        var uploadedBytes = 0L
        var driveFileId: String? = null

        while (uploadedBytes < totalSize) {
            val currentChunkSize = minOf(chunkSize.toLong(), totalSize - uploadedBytes).toInt()
            val start = uploadedBytes
            val end = uploadedBytes + currentChunkSize - 1

            val chunkBytes = bytes.copyOfRange(uploadedBytes.toInt(), (uploadedBytes + currentChunkSize).toInt())
            val chunkBody = chunkBytes.toRequestBody(mimeType.toMediaType())

            val request = Request.Builder()
                .url(sessionUri)
                .put(chunkBody)
                .header("Content-Type", mimeType)
                .header("Content-Length", currentChunkSize.toString())
                .header("Content-Range", "bytes $start-$end/$totalSize")
                .build()

            val response = client.newCall(request).execute()
            val code = response.code
            val bodyString = response.body?.string() ?: ""

            if (end + 1 < totalSize) {
                if (code != 308 && code != 200 && code != 201) {
                    error("Google Drive upload chunk failed at $start-$end/$totalSize with HTTP $code: $bodyString")
                }
            } else {
                if (code != 200 && code != 201) {
                    error("Google Drive upload failed on final chunk with HTTP $code: $bodyString")
                }
                val json = JSONObject(bodyString)
                driveFileId = json.getString("id")
            }

            uploadedBytes += currentChunkSize
        }

        return driveFileId ?: error("Drive upload response missing file ID")
    }

    fun publishResource(audience: String, sessionIds: List<String>) {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            runCatching {
                api.publishResource(
                    id = detail.id,
                    body = PublishResourceRequest(audience = audience, sessionIds = sessionIds),
                ).data
            }
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            detail = updated,
                            isPublishGrantsVisible = false,
                            statusMessage = "Publication settings saved ($audience)",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            errorMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun promoteResource() {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            runCatching { api.promoteResource(detail.id).data }
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            detail = updated,
                            statusMessage = "Promoted to PLATFORM directory",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            errorMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun revokePlatform() {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            runCatching { api.revokePlatformResource(detail.id).data }
                .onSuccess { updated ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            detail = updated,
                            statusMessage = "Revoked from PLATFORM publication",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            errorMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun deleteResource(reason: String?, onSuccess: () -> Unit) {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            if (_uiState.value.isCr || (_uiState.value.isTeacher && _uiState.value.isOwner)) {
                runCatching { api.deleteResourceAsCr(detail.id).data }
                    .onSuccess {
                        _uiState.update { it.copy(isActionLoading = false, isDeleteDialogVisible = false) }
                        onSuccess()
                    }
                    .onFailure { err ->
                        _uiState.update {
                            it.copy(
                                isActionLoading = false,
                                errorMessage = ApiErrorMapper.fromThrowable(err).message,
                            )
                        }
                    }
            } else {
                runCatching { api.requestDeletion(detail.id, ReasonRequest(reason ?: "Delete requested by owner")) }
                    .onSuccess {
                        _uiState.update {
                            it.copy(
                                isActionLoading = false,
                                isDeleteDialogVisible = false,
                                statusMessage = "Deletion request submitted for CR review",
                            )
                        }
                    }
                    .onFailure { err ->
                        _uiState.update {
                            it.copy(
                                isActionLoading = false,
                                errorMessage = ApiErrorMapper.fromThrowable(err).message,
                            )
                        }
                    }
            }
        }
    }

    fun reportResource(reason: String) {
        val detail = _uiState.value.detail ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, statusMessage = null, errorMessage = null) }
            runCatching { api.fileReport(FileReportRequest(detail.id, reason)) }
                .onSuccess { resp ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            isReportDialogVisible = false,
                            statusMessage = resp.message ?: "Report submitted for review",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            errorMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun setEditMetadataVisible(visible: Boolean) {
        _uiState.update { it.copy(isEditMetadataVisible = visible) }
    }

    fun setUploadVersionVisible(visible: Boolean) {
        _uiState.update { it.copy(isUploadVersionVisible = visible) }
    }

    fun setPublishGrantsVisible(visible: Boolean) {
        _uiState.update { it.copy(isPublishGrantsVisible = visible) }
    }

    fun setDeleteDialogVisible(visible: Boolean) {
        _uiState.update { it.copy(isDeleteDialogVisible = visible) }
    }

    fun setReportDialogVisible(visible: Boolean) {
        _uiState.update { it.copy(isReportDialogVisible = visible) }
    }

    fun toggleStatsExpanded() {
        _uiState.update { it.copy(isStatsExpanded = !it.isStatsExpanded) }
    }

    fun setSelectedVersionNo(versionNo: Int?) {
        _uiState.update { it.copy(selectedVersionNo = versionNo) }
    }

    fun clearStatusMessage() {
        _uiState.update { it.copy(statusMessage = null) }
    }

    fun clearErrorMessage() {
        _uiState.update { it.copy(errorMessage = null) }
    }

    fun clearExternalOpenRequest() {
        _uiState.update { it.copy(externalOpenRequest = null) }
    }

    fun showExternalOpenError(message: String) {
        _uiState.update { it.copy(externalOpenRequest = null, errorMessage = message) }
    }

    private fun isInAppRenderable(mimeType: String): Boolean =
        mimeType == "application/pdf" || mimeType.startsWith("image/")

    private suspend fun copyToOfficePreviewUri(
        resourceId: String,
        versionNo: Int,
        mimeType: String,
        input: java.io.InputStream,
    ): Uri = withContext(Dispatchers.IO) {
        val ext = when (mimeType) {
            "application/msword" -> "doc"
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> "docx"
            "application/vnd.ms-powerpoint" -> "ppt"
            "application/vnd.openxmlformats-officedocument.presentationml.presentation" -> "pptx"
            else -> "bin"
        }
        val dir = File(context.cacheDir, "office_previews").apply { mkdirs() }
        val target = File(dir, "${resourceId}_v${versionNo}.$ext")
        FileOutputStream(target).use { out -> input.use { it.copyTo(out) } }
        FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", target)
    }

    private data class PreviewResult(
        val bitmaps: List<Bitmap>,
        val isProtected: Boolean,
        val title: String,
        val courseName: String,
        val mimeType: String,
        val versionNo: Int,
        val externalUri: Uri?,
    )

    fun closePreview() {
        _uiState.update { it.copy(previewPages = emptyList(), previewProtected = false) }
    }

    private suspend fun renderFromStream(input: java.io.InputStream, mimeType: String): List<Bitmap> =
        withContext(Dispatchers.IO) {
            if (mimeType.startsWith("image/")) {
                val bmp = input.use { BitmapFactory.decodeStream(it) }
                return@withContext if (bmp != null) listOf(bmp) else emptyList()
            }
            if (mimeType == "application/pdf") {
                val temp = File.createTempFile("notekoi_preview_", ".pdf", context.cacheDir)
                try {
                    FileOutputStream(temp).use { out -> input.use { it.copyTo(out) } }
                    val pfd = ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY)
                    val renderer = PdfRenderer(pfd)
                    val pages = mutableListOf<Bitmap>()
                    for (i in 0 until renderer.pageCount.coerceAtMost(30)) {
                        renderer.openPage(i).use { page ->
                            val bmp = Bitmap.createBitmap(page.width * 2, page.height * 2, Bitmap.Config.ARGB_8888)
                            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                            pages.add(bmp)
                        }
                    }
                    renderer.close()
                    pfd.close()
                    return@withContext pages
                } finally {
                    temp.delete()
                }
            }
            emptyList()
        }
}
