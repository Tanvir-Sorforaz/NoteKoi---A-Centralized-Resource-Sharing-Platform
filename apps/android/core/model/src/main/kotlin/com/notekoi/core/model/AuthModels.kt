package com.notekoi.core.model

import kotlinx.serialization.Serializable

@Serializable
data class ApiEnvelope<T>(
    val success: Boolean,
    val message: String,
    val data: T,
    val meta: PageMeta? = null,
)

@Serializable
data class PageMeta(
    val page: Int? = null,
    val pageSize: Int? = null,
    val total: Int? = null,
    val totalPages: Int? = null,
)

@Serializable
data class ApiFieldError(
    val path: String? = null,
    val message: String? = null,
    val retryAfterSeconds: Int? = null,
)

@Serializable
data class ApiErrorEnvelope(
    val success: Boolean = false,
    val message: String = "Something went wrong",
    val code: String = "UNKNOWN_ERROR",
    val errors: List<ApiFieldError> = emptyList(),
)

@Serializable
data class EntityRef(
    val id: String,
    val name: String,
    val code: String? = null,
)

@Serializable
data class PublicRole(
    val id: String,
    val role: UserRoleType,
    val scope: RoleScope,
    val college: EntityRef? = null,
    val department: EntityRef? = null,
    val session: EntityRef? = null,
    val expiresAt: String? = null,
)

@Serializable
data class UserProfileView(
    val kind: String, // "student" | "teacher"
    val id: String,
    val college: EntityRef,
    val department: EntityRef? = null,
    val session: EntityRef? = null,
    val departments: List<EntityRef> = emptyList(),
    val regNo: String? = null,
    val includeOtherColleges: Boolean = false,
    val verificationStatus: ProfileVerificationStatus,
    val rejectedReason: String? = null,
)

@Serializable
data class MeResponse(
    val id: String,
    val name: String,
    val email: String,
    val type: UserType,
    val accountStatus: AccountStatus,
    val emailVerifiedAt: String? = null,
    val profile: UserProfileView? = null,
    val roles: List<PublicRole> = emptyList(),
)

@Serializable
data class LoginResponse(
    val user: MeResponse,
    val token: String,
    val refreshToken: String,
    val tokenType: String = "Bearer",
    val expiresAt: String,
    val expiresInSeconds: Long,
)

@Serializable
data class RefreshResponse(
    val token: String,
    val refreshToken: String,
    val tokenType: String = "Bearer",
    val expiresAt: String,
    val expiresInSeconds: Long,
)

@Serializable
data class UploadTokenResponse(
    val token: String,
    val tokenType: String = "Bearer",
    val expiresAt: String,
    val expiresInSeconds: Long,
)

@Serializable
data class SimpleMessageResponse(
    val message: String? = null,
    val retryAfterSeconds: Int? = null,
)

@Serializable
data class RegisterResponse(
    val userId: String,
    val email: String,
    val type: UserType,
    val verificationEmailSent: Boolean = false,
)
