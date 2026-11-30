package com.notekoi.feature.upload

import android.content.Context
import android.net.Uri
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.notekoi.core.network.NoteKoiApi
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody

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
            val bytes = appContext.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: error("Cannot read selected file")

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
        }.fold(
            onSuccess = { Result.success() },
            onFailure = { err ->
                Result.failure(
                    workDataOf(
                        KEY_ERROR to (err.message ?: "Upload failed"),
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
                    ),
                )
            },
        )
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
