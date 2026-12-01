package com.notekoi.core.model

import kotlinx.serialization.Serializable

@Serializable
enum class UserType {
    STUDENT,
    TEACHER,
    PLATFORM_ADMIN,
}

@Serializable
enum class UploaderType {
    STUDENT,
    TEACHER,
    ADMIN,
}

@Serializable
enum class AccountStatus {
    ACTIVE,
    SUSPENDED,
}

@Serializable
enum class ProfileVerificationStatus {
    PENDING_VERIFICATION,
    ACTIVE,
    REJECTED,
}

@Serializable
enum class UserRoleType {
    CR,
    CO_CR,
    SUB_ADMIN,
    PLATFORM_ADMIN,
}

@Serializable
enum class RoleScope {
    DEPARTMENT_SESSION,
    COLLEGE,
    PLATFORM,
}

@Serializable
enum class AppointmentType {
    STANDARD,
    EMERGENCY,
}

@Serializable
enum class ResourceType(val label: String) {
    NOTES("Notes"),
    SLIDES("Slides"),
    ASSIGNMENT("Assignment"),
    QUESTION_BANK("Question Bank"),
    BOOK("Book"),
    OTHER("Other"),
}

@Serializable
enum class AudienceType(val label: String) {
    PRIVATE("Private"),
    COLLEGE("College"),
    PERMITTED("Permitted"),
    PLATFORM("Platform"),
}

@Serializable
enum class ResourceState(val label: String) {
    PENDING("Pending"),
    IN_REVIEW("In review"),
    APPROVED("Approved"),
    REJECTED("Rejected"),
    DELETED("Deleted"),
}

@Serializable
enum class VersionState(val label: String) {
    PENDING("Pending"),
    IN_REVIEW("In review"),
    APPROVED("Approved"),
    REJECTED("Rejected"),
    SUPERSEDED("Superseded"),
}

@Serializable
enum class FolderState {
    ACTIVE,
    ARCHIVED,
}

@Serializable
enum class ReportStatus {
    PENDING,
    RESOLVED,
    DISMISSED,
}

@Serializable
enum class DeletionRequestStatus {
    PENDING,
    APPROVED,
    DENIED,
}

@Serializable
enum class EscalationStatus {
    OPEN,
    RESOLVED,
    DISMISSED,
}

@Serializable
enum class PromotionRequestStatus {
    PENDING,
    APPROVED,
    DISMISSED,
}

@Serializable
enum class NotificationType {
    RESOURCE_APPROVED,
    RESOURCE_REJECTED,
    RESOURCE_SHARED,
    RESOURCE_DELETED,
    DELETION_APPROVED,
    DELETION_DENIED,
    RESOURCE_UPDATED,
    PROMOTION_REQUESTED,
    PROMOTION_APPROVED,
    PROMOTION_DISMISSED,
}
