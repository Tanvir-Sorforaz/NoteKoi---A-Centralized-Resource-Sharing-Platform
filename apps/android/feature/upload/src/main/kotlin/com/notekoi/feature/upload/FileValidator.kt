package com.notekoi.feature.upload

object FileValidator {
    const val MAX_UPLOAD_BYTES = 50L * 1024L * 1024L

    val UNPROTECTED_MIMES = setOf(
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "image/png",
        "image/jpeg",
    )

    val PROTECTED_MIMES = setOf(
        "application/pdf",
        "image/png",
        "image/jpeg",
    )

    val OFFICE_MIMES = setOf(
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    )

    fun validateFile(mimeType: String?, sizeBytes: Long): String? {
        if (sizeBytes <= 0L) return "Selected file is empty."
        if (sizeBytes > MAX_UPLOAD_BYTES) return "File exceeds the 50 MB limit."
        if (mimeType == null || mimeType !in UNPROTECTED_MIMES) {
            return "Unsupported file type. Allowed: PDF, DOC/DOCX, PPT/PPTX, PNG, JPG."
        }
        return null
    }

    fun isProtectedEligible(mimeType: String?, fileName: String? = null): Boolean {
        if (isOfficeDoc(mimeType, fileName)) return false
        return mimeType != null && mimeType in PROTECTED_MIMES
    }

    fun isOfficeDoc(mimeType: String?, fileName: String? = null): Boolean {
        if (mimeType != null && mimeType in OFFICE_MIMES) return true
        val lower = fileName?.lowercase() ?: ""
        return lower.endsWith(".doc") || lower.endsWith(".docx") || lower.endsWith(".ppt") || lower.endsWith(".pptx")
    }
}
