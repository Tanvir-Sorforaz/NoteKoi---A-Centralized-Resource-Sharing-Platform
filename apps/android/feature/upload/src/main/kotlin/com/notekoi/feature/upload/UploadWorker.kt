package com.notekoi.feature.upload

import android.content.Context
import android.net.Uri
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.notekoi.core.network.CompleteUploadRequest
import com.notekoi.core.network.InitUploadRequest
import com.notekoi.core.network.NoteKoiApi
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

@HiltWorker
class UploadWorker @AssistedInject constructor(
    @Assisted private val appContext: Context,
    @Assisted workerParams: WorkerParameters,
    private val api: NoteKoiApi,
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val uriString = inputData.getString(KEY_FILE_URI) ?: return Result.failure()
        val fileName = inputData.getString(KEY_FILE_NAME) ?: "upload.bin"
        val mimeType = inputData.getString(KEY_MIME_TYPE) ?: "application/octet-stream"
        val title = inputData.getString(KEY_TITLE) ?: return Result.failure()
        val resourceType = inputData.getString(KEY_RESOURCE_TYPE) ?: return Result.failure()
        val courseId = inputData.getString(KEY_COURSE_ID) ?: return Result.failure()
        val folderId = inputData.getString(KEY_FOLDER_ID)
        val audience = inputData.getString(KEY_AUDIENCE)
        val tags = inputData.getString(KEY_TAGS)
        val isProtected = inputData.getBoolean(KEY_IS_PROTECTED, false)
        val description = inputData.getString(KEY_DESCRIPTION)
        val categoryId = inputData.getString(KEY_CATEGORY_ID)
        val semesterCourseId = inputData.getString(KEY_SEMESTER_COURSE_ID)
        val sessionIds = inputData.getString(KEY_SESSION_IDS)

        return runCatching {
            val tokenResp = api.uploadToken().data
            val uri = Uri.parse(uriString)
            val bytes = if (uri.scheme == "file") {
                val file = java.io.File(uri.path ?: uri.schemeSpecificPart)
                if (file.exists()) file.readBytes() else null
            } else {
                appContext.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            } ?: error("Cannot read selected file ($fileName)")

            val fileSize = bytes.size.toLong()

            val initResp = api.initUpload(
                "Bearer ${tokenResp.token}",
                InitUploadRequest(
                    fileName = fileName,
                    mimeType = mimeType,
                    sizeBytes = fileSize,
                    isProtected = isProtected,
                ),
            ).data

            val sessionUri = initResp.sessionUri
            if (initResp.mode == "DIRECT_DRIVE" && !sessionUri.isNullOrBlank()) {
                val driveFileId = uploadToDriveInChunks(
                    sessionUri = sessionUri,
                    bytes = bytes,
                    mimeType = mimeType,
                    onProgress = { progressPercent ->
                        setProgress(workDataOf("progress" to progressPercent))
                    },
                )

                val tagList = tags?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }
                val sessionList = sessionIds?.split(",")?.map { it.trim() }?.filter { it.isNotEmpty() }

                api.completeUpload(
                    "Bearer ${tokenResp.token}",
                    CompleteUploadRequest(
                        uploadSessionId = initResp.uploadSessionId,
                        driveFileId = driveFileId,
                        title = title,
                        resourceType = resourceType,
                        courseId = courseId,
                        description = description,
                        tags = tagList,
                        audience = audience,
                        isProtected = isProtected,
                        folderId = folderId,
                        semesterCourseId = semesterCourseId,
                        categoryId = categoryId,
                        sessionIds = sessionList,
                    ),
                )
            } else {
                val fileBody = bytes.toRequestBody(mimeType.toMediaType())
                val filePart = MultipartBody.Part.createFormData("file", fileName, fileBody)

                val textPlain = "text/plain".toMediaType()
                val fields = buildMap<String, RequestBody> {
                    put("title", title.toRequestBody(textPlain))
                    put("resourceType", resourceType.toRequestBody(textPlain))
                    put("courseId", courseId.toRequestBody(textPlain))
                    put("isProtected", isProtected.toString().toRequestBody(textPlain))
                    folderId?.takeIf { it.isNotBlank() }?.let { put("folderId", it.toRequestBody(textPlain)) }
                    audience?.takeIf { it.isNotBlank() }?.let { put("audience", it.toRequestBody(textPlain)) }
                    tags?.takeIf { it.isNotBlank() }?.let { put("tags", it.toRequestBody(textPlain)) }
                    description?.takeIf { it.isNotBlank() }?.let { put("description", it.toRequestBody(textPlain)) }
                    categoryId?.takeIf { it.isNotBlank() }?.let { put("categoryId", it.toRequestBody(textPlain)) }
                    semesterCourseId?.takeIf { it.isNotBlank() }?.let { put("semesterCourseId", it.toRequestBody(textPlain)) }
                    sessionIds?.takeIf { it.isNotBlank() }?.let { put("sessionIds", it.toRequestBody(textPlain)) }
                }

                api.uploadResource("Bearer ${tokenResp.token}", filePart, fields)
            }
        }.fold(
            onSuccess = {
                val uri = Uri.parse(uriString)
                if (uri.scheme == "file") {
                    java.io.File(uri.path ?: uri.schemeSpecificPart).delete()
                }
                Result.success()
            },
            onFailure = { err ->
                android.util.Log.e("UploadWorker", "UploadWorker failed for $fileName ($uriString)", err)
                val serverMsg = if (err is retrofit2.HttpException) {
                    val errBody = err.response()?.errorBody()?.string()
                    runCatching {
                        val json = JSONObject(errBody ?: "")
                        val msg = json.optString("message")
                        val errors = json.optJSONArray("errors")
                        if (errors != null && errors.length() > 0) {
                            val firstErr = errors.getJSONObject(0)
                            "${msg}: ${firstErr.optString("message")}"
                        } else {
                            msg
                        }
                    }.getOrNull()
                } else null

                val friendlyError = when {
                    !serverMsg.isNullOrBlank() -> serverMsg
                    err is SecurityException || err.message?.contains("Cannot read selected file") == true ->
                        "File access permission expired. Tap Dismiss and select the file again via + Upload."
                    else -> err.message ?: "Upload failed"
                }
                Result.failure(
                    workDataOf(
                        KEY_ERROR to friendlyError,
                        KEY_FILE_URI to uriString,
                        KEY_FILE_NAME to fileName,
                        KEY_MIME_TYPE to mimeType,
                        KEY_TITLE to title,
                        KEY_RESOURCE_TYPE to resourceType,
                        KEY_COURSE_ID to courseId,
                        KEY_FOLDER_ID to folderId,
                        KEY_AUDIENCE to audience,
                        KEY_TAGS to tags,
                        KEY_IS_PROTECTED to isProtected,
                        KEY_DESCRIPTION to description,
                        KEY_CATEGORY_ID to categoryId,
                        KEY_SEMESTER_COURSE_ID to semesterCourseId,
                        KEY_SESSION_IDS to sessionIds,
                    ),
                )
            },
        )
    }

    private suspend fun uploadToDriveInChunks(
        sessionUri: String,
        bytes: ByteArray,
        mimeType: String,
        onProgress: suspend (progressPercent: Int) -> Unit,
    ): String {
        val client = OkHttpClient.Builder()
            .connectTimeout(60, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .build()

        val totalSize = bytes.size.toLong()
        val chunkSize = 4 * 1024 * 1024 // 4 MiB chunks for Google Drive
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
            val progress = ((uploadedBytes.toDouble() / totalSize) * 100).toInt()
            onProgress(progress)
        }

        return driveFileId ?: error("Drive upload response missing file ID")
    }

    companion object {
        const val TAG_UPLOAD = "notekoi_upload"
        const val KEY_FILE_URI = "file_uri"
        const val KEY_FILE_NAME = "file_name"
        const val KEY_MIME_TYPE = "mime_type"
        const val KEY_TITLE = "title"
        const val KEY_RESOURCE_TYPE = "resource_type"
        const val KEY_COURSE_ID = "course_id"
        const val KEY_FOLDER_ID = "folder_id"
        const val KEY_AUDIENCE = "audience"
        const val KEY_TAGS = "tags"
        const val KEY_IS_PROTECTED = "is_protected"
        const val KEY_DESCRIPTION = "description"
        const val KEY_CATEGORY_ID = "category_id"
        const val KEY_SEMESTER_COURSE_ID = "semester_course_id"
        const val KEY_SESSION_IDS = "session_ids"
        const val KEY_ERROR = "error"
    }
}
