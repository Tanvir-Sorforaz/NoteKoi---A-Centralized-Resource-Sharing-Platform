package com.notekoi.core.model

import kotlinx.serialization.Serializable

@Serializable
data class ResourceVersionView(
    val id: String,
    val versionNo: Int,
    val state: VersionState,
    val rejectionReason: String? = null,
    val createdAt: String,
    val mimeType: String? = null,
    val sizeBytes: Long? = null,
    val isCurrent: Boolean? = null,
)

@Serializable
data class ResourceGrant(
    val sessionId: String,
    val sessionName: String,
)

@Serializable
data class ResourceDetail(
    val id: String,
    val title: String,
    val description: String? = null,
    val tags: List<String> = emptyList(),
    val resourceType: String,
    val audience: AudienceType,
    val isProtected: Boolean = false,
    val folderId: String? = null,
    val state: ResourceState,
    val uploaderType: UploaderType,
    val collegeId: String,
    val departmentId: String,
    val courseId: String,
    val sessionId: String? = null,
    val createdAt: String,
    val updatedAt: String,
    val uploader: EntityRef,
    val college: EntityRef,
    val department: EntityRef,
    val course: EntityRef,
    val session: EntityRef? = null,
    val currentVersionId: String? = null,
    val versions: List<ResourceVersionView> = emptyList(),
    val grants: List<ResourceGrant> = emptyList(),
)

@Serializable
data class ResourceListItem(
    val id: String,
    val title: String,
    val description: String? = null,
    val tags: List<String> = emptyList(),
    val resourceType: String,
    val audience: AudienceType,
    val isProtected: Boolean = false,
    val folderId: String? = null,
    val state: ResourceState,
    val uploaderType: UploaderType,
    val collegeId: String,
    val sessionId: String? = null,
    val semesterId: String? = null,
    val semester: String? = null,
    val semesterCourseId: String? = null,
    val categoryId: String? = null,
    val category: String? = null,
    val pendingDeletionRequestId: String? = null,
    val createdAt: String,
    val updatedAt: String,
    val uploader: EntityRef,
    val college: EntityRef? = null,
    val department: EntityRef,
    val course: EntityRef,
    val session: EntityRef? = null,
    val versionNo: Int? = null,
    val latestVersionState: VersionState? = null,
    val rejectionReason: String? = null,
    val mimeType: String? = null,
    val sizeBytes: Long? = null,
)

@Serializable
data class ResourceVersionStat(
    val versionNo: Int,
    val views: Int,
    val downloads: Int,
)

@Serializable
data class ResourceStatsResponse(
    val resourceId: String,
    val totalViews: Int,
    val uniqueViewers: Int,
    val totalDownloads: Int,
    val offlineSaves: Int,
    val versionStats: List<ResourceVersionStat> = emptyList(),
    val lastViewedAt: String? = null,
)

@Serializable
data class FolderItem(
    val id: String,
    val name: String,
    val parentId: String? = null,
    val courseId: String? = null,
    val depth: Int = 0,
    val state: FolderState = FolderState.ACTIVE,
    val resourceCount: Int = 0,
    val childCount: Int = 0,
    val grantCount: Int = 0,
    val children: List<FolderItem> = emptyList(),
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class NotificationPayload(
    val resourceId: String? = null,
    val resourceTitle: String? = null,
    val reason: String? = null,
    val sessionName: String? = null,
)

@Serializable
data class NotificationItem(
    val id: String,
    val type: NotificationType,
    val payload: NotificationPayload = NotificationPayload(),
    val readAt: String? = null,
    val createdAt: String,
) {
    fun displayTitle(): String = when (type) {
        NotificationType.RESOURCE_APPROVED -> "Resource approved"
        NotificationType.RESOURCE_REJECTED -> "Resource rejected"
        NotificationType.RESOURCE_SHARED -> "Resource shared with your batch"
        NotificationType.RESOURCE_DELETED -> "Resource removed"
        NotificationType.DELETION_APPROVED -> "Deletion request approved"
        NotificationType.DELETION_DENIED -> "Deletion request denied"
        NotificationType.RESOURCE_UPDATED -> "Lecture updated"
        NotificationType.PROMOTION_REQUESTED -> "Promotion requested"
        NotificationType.PROMOTION_APPROVED -> "Promotion approved"
        NotificationType.PROMOTION_DISMISSED -> "Promotion request dismissed"
    }

    fun displayBody(): String {
        val title = payload.resourceTitle ?: "Resource"
        return when (type) {
            NotificationType.RESOURCE_APPROVED -> "$title is now live."
            NotificationType.RESOURCE_REJECTED -> "$title was rejected${payload.reason?.let { ": $it" } ?: "."}"
            NotificationType.RESOURCE_SHARED -> "$title was shared${payload.sessionName?.let { " with $it" } ?: "."}"
            NotificationType.RESOURCE_DELETED -> "$title was deleted."
            NotificationType.DELETION_APPROVED -> "Deletion approved for $title."
            NotificationType.DELETION_DENIED -> "Deletion denied for $title${payload.reason?.let { ": $it" } ?: "."}"
            NotificationType.RESOURCE_UPDATED -> "$title has been updated to a new version."
            NotificationType.PROMOTION_REQUESTED -> "${payload.sessionName ?: "A batch"} requested platform promotion for $title."
            NotificationType.PROMOTION_APPROVED -> "$title is now promoted to Platform-wide access!"
            NotificationType.PROMOTION_DISMISSED -> "Promotion request for $title was dismissed${payload.reason?.let { ": $it" } ?: "."}"
        }
    }
}

@Serializable
data class CategoryItem(
    val id: String? = null,
    val name: String,
    val isSystem: Boolean = false,
    val fileCount: Int = 0,
)

@Serializable
data class SemesterCourseItem(
    val id: String,
    val courseId: String,
    val name: String? = null,
    val courseName: String? = null,
    val department: String? = null,
    val departmentName: String? = null,
    val semesterName: String? = null,
    val fileCount: Int = 0,
    val teacherNames: List<String> = emptyList(),
    val categories: List<CategoryItem> = emptyList(),
) {
    fun displayName(): String = name ?: courseName ?: "Course"
}

@Serializable
data class SemesterDetailResponse(
    val id: String,
    val number: Int,
    val name: String,
    val courses: List<SemesterCourseItem> = emptyList(),
)

@Serializable
data class PromotionRequestItem(
    val id: String,
    val resourceId: String,
    val requestedById: String,
    val teacherId: String,
    val sessionId: String,
    val note: String? = null,
    val status: PromotionRequestStatus,
    val decisionReason: String? = null,
    val decidedAt: String? = null,
    val createdAt: String,
    val updatedAt: String,
    val resource: ResourceListItem? = null,
    val requestedBy: EntityRef? = null,
    val teacher: EntityRef? = null,
    val session: EntityRef? = null,
)

@Serializable
data class CreatePromotionRequestBody(
    val note: String? = null,
)

@Serializable
data class DismissPromotionRequestBody(
    val reason: String? = null,
)

@Serializable
data class BulkPromoteRequest(
    val resourceIds: List<String>,
)

@Serializable
data class BulkPromoteResponse(
    val promotedCount: Int,
    val promotedIds: List<String> = emptyList(),
)

@Serializable
data class RegisterPushTokenRequest(
    val token: String,
    val platform: String = "ANDROID",
)
