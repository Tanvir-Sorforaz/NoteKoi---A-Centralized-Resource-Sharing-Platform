package com.notekoi.feature.home

import android.content.Context
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.FactCheck
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkInfo
import androidx.work.WorkManager
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.database.ReadingProgressDao
import com.notekoi.core.database.ReadingProgressEntity
import com.notekoi.core.model.ProfileVerificationStatus
import com.notekoi.core.model.UserRoleType
import com.notekoi.core.model.UserType
import com.notekoi.core.ui.components.NoteKoiActionStatusCard
import com.notekoi.core.ui.components.NoteKoiContinueReadingCard
import com.notekoi.core.ui.components.NoteKoiCourseCard
import com.notekoi.core.ui.theme.LocalNoteKoiColors
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import com.notekoi.feature.upload.UploadWorker
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import javax.inject.Inject

data class FailedUploadBanner(
    val title: String,
    val errorMessage: String,
    val retryData: androidx.work.Data,
)

data class HomeCourseItem(
    val id: String,
    val code: String,
    val name: String,
    val teacherOrDept: String,
    val fileCount: Int,
)

data class HomeActivityItem(
    val title: String,
    val meta: String,
    val iconName: String,
)

@HiltViewModel
class HomeViewModel @Inject constructor(
    @ApplicationContext context: Context,
    sessionManager: SessionManager,
    readingProgressDao: ReadingProgressDao,
) : ViewModel() {
    private val workManager = WorkManager.getInstance(context)

    val session: StateFlow<SessionState> = sessionManager.state
    val recentReading: StateFlow<List<ReadingProgressEntity>> = readingProgressDao.observeRecent()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val failedUpload: StateFlow<FailedUploadBanner?> = workManager
        .getWorkInfosByTagFlow(UploadWorker.TAG_UPLOAD)
        .map { infos ->
            val failed = infos.lastOrNull { it.state == WorkInfo.State.FAILED } ?: return@map null
            val data = failed.outputData
            val title = data.getString(UploadWorker.KEY_TITLE) ?: "Upload"
            val error = data.getString(UploadWorker.KEY_ERROR) ?: "Upload failed"
            FailedUploadBanner(title = title, errorMessage = error, retryData = data)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    fun retryUpload(banner: FailedUploadBanner) {
        workManager.pruneWork()
        val request = OneTimeWorkRequestBuilder<UploadWorker>()
            .addTag(UploadWorker.TAG_UPLOAD)
            .setInputData(banner.retryData)
            .build()
        workManager.enqueue(request)
    }

    fun dismissFailedUpload() {
        workManager.pruneWork()
    }
}

@Composable
fun HomeScreen(
    onOpenSavedOffline: () -> Unit,
    onOpenResubmit: () -> Unit,
    onOpenResource: (String) -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenReview: () -> Unit = {},
    onOpenAdmin: () -> Unit = {},
    viewModel: HomeViewModel = hiltViewModel(),
) {
    val session by viewModel.session.collectAsStateWithLifecycle()
    val recent by viewModel.recentReading.collectAsStateWithLifecycle()
    val failedUpload by viewModel.failedUpload.collectAsStateWithLifecycle()

    HomeContent(
        session = session,
        recent = recent,
        failedUpload = failedUpload,
        onOpenSavedOffline = onOpenSavedOffline,
        onOpenResubmit = onOpenResubmit,
        onOpenResource = onOpenResource,
        onOpenLibrary = onOpenLibrary,
        onOpenReview = onOpenReview,
        onOpenAdmin = onOpenAdmin,
        onRetryUpload = { viewModel.retryUpload(it) },
        onDismissFailedUpload = viewModel::dismissFailedUpload,
    )
}

/**
 * Stateless HomeContent matching the strict declutter rules across all 3 HTML mockups:
 * 1. Single Actionable Status Card (prioritized, only shown when actionable).
 * 2. Continue Reading Carousel (238dp horizontal cards or clean empty state).
 * 3. Primary Task List (Semester courses / Linked courses / Activity highlights).
 */
@Composable
fun HomeContent(
    session: SessionState,
    recent: List<ReadingProgressEntity>,
    failedUpload: FailedUploadBanner?,
    onOpenSavedOffline: () -> Unit,
    onOpenResubmit: () -> Unit,
    onOpenResource: (String) -> Unit,
    onOpenLibrary: () -> Unit,
    onOpenReview: () -> Unit,
    onOpenAdmin: () -> Unit,
    onRetryUpload: (FailedUploadBanner) -> Unit,
    onDismissFailedUpload: () -> Unit,
    modifier: Modifier = Modifier,
    customCourses: List<HomeCourseItem>? = null,
    customActivities: List<HomeActivityItem>? = null,
) {
    val auth = session as? SessionState.Authenticated
    val roles = auth?.user?.roles?.map { it.role } ?: emptyList()
    val isPlatformAdmin = auth?.user?.type == UserType.PLATFORM_ADMIN
    val isSubAdmin = UserRoleType.SUB_ADMIN in roles
    val isCr = UserRoleType.CR in roles || UserRoleType.CO_CR in roles
    val isTeacher = auth?.user?.type == UserType.TEACHER

    // Standard catalog courses fallback for students/CRs
    val defaultCourses = customCourses ?: listOf(
        HomeCourseItem("c1", "CSE-3101", "Algorithms & Problem Solving", "Dr. Mahmudul Hasan", 18),
        HomeCourseItem("c2", "CSE-3103", "Operating Systems", "Dr. Mahmudul Hasan", 14),
        HomeCourseItem("c3", "CSE-3105", "Database Management Systems", "Engr. Farhana Ahmed", 12),
        HomeCourseItem("c4", "CSE-3107", "Software Engineering", "Tanvir Hossain", 9),
    )

    // Default college governance activities for Sub Admin / Platform Admin
    val defaultActivities = customActivities ?: listOf(
        HomeActivityItem("Teacher Verified: Dr. Mahmudul Hasan", "Dept of CSE, ICT • Approved by Sub Admin", "check_circle"),
        HomeActivityItem("CR Appointed: Arafat Rahman", "CSE Batch 2023-24 • Appointed by Sub Admin", "how_to_reg"),
        HomeActivityItem("Audit Log: Category Renamed", "Sir's slides locked • College scope enforced", "receipt_long"),
    )

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        // =====================================================================
        // SECTION 1: SINGLE ACTIONABLE STATUS CARD (STRICT PRIORITY LADDER)
        // =====================================================================
        when {
            // 1. Offline Mode (Highest priority banner)
            auth?.isOffline == true -> {
                item {
                    NoteKoiActionStatusCard(
                        title = "You are offline",
                        subtitle = "Saved files — including encrypted Protected notes — remain readable offline.",
                        actionLabel = "Open Saved offline",
                        icon = Icons.Outlined.CloudOff,
                        containerColor = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        onAction = onOpenSavedOffline,
                    )
                }
            }

            // 2. WorkManager Upload Failed
            failedUpload != null -> {
                item {
                    NoteKoiActionStatusCard(
                        title = "Upload failed: ${failedUpload.title}",
                        subtitle = failedUpload.errorMessage,
                        actionLabel = "Retry upload",
                        icon = Icons.Outlined.SyncProblem,
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                        contentColor = MaterialTheme.colorScheme.onErrorContainer,
                        onAction = { onRetryUpload(failedUpload) },
                        secondaryActionLabel = "Dismiss",
                        onSecondaryAction = onDismissFailedUpload,
                    )
                }
            }

            // 3. Verification Gate (Rejected or Pending)
            auth?.user?.profile?.verificationStatus == ProfileVerificationStatus.REJECTED -> {
                item {
                    NoteKoiActionStatusCard(
                        title = "Profile verification rejected",
                        subtitle = auth.user.profile?.rejectedReason ?: "Update your registration details and resubmit.",
                        actionLabel = "Edit & Resubmit",
                        icon = Icons.Outlined.ErrorOutline,
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                        contentColor = MaterialTheme.colorScheme.onErrorContainer,
                        onAction = onOpenResubmit,
                    )
                }
            }

            auth?.user?.profile?.verificationStatus == ProfileVerificationStatus.PENDING_VERIFICATION -> {
                item {
                    val extended = LocalNoteKoiColors.current
                    NoteKoiActionStatusCard(
                        title = "Verification pending",
                        subtitle = if (isTeacher) "Your college Sub Admin is reviewing your faculty account. Browse Platform resources in the meantime."
                        else "Your batch CR / Co-CR is reviewing your account. Browse Platform resources in the meantime.",
                        actionLabel = "Browse Library",
                        icon = Icons.Outlined.HourglassTop,
                        containerColor = extended.warningContainer,
                        contentColor = extended.onWarningContainer,
                        onAction = onOpenLibrary,
                    )
                }
            }

            // 4. Role Action Cards (When Active & Online)
            isCr -> {
                item {
                    NoteKoiActionStatusCard(
                        title = "CR Moderation Queue",
                        subtitle = "Pending uploads and student registrations awaiting review for your batch.",
                        actionLabel = "Open Review",
                        icon = Icons.AutoMirrored.Outlined.FactCheck,
                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                        onAction = onOpenReview,
                    )
                }
            }

            isSubAdmin -> {
                item {
                    NoteKoiActionStatusCard(
                        title = "College Governance Hub",
                        subtitle = "Pending teacher verifications and reports awaiting resolution in your college.",
                        actionLabel = "Open Review",
                        icon = Icons.Outlined.AccountBalance,
                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                        onAction = onOpenReview,
                    )
                }
            }

            isPlatformAdmin -> {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        NoteKoiActionStatusCard(
                            title = "Platform Health & Overrides",
                            subtitle = "Global system status: PostgreSQL OK, Redis OK. Review audit logs & overrides.",
                            actionLabel = "Open Admin",
                            icon = Icons.Outlined.Dns,
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            onAction = onOpenAdmin,
                        )

                        // Web Console Companion Notice from Part 2B HTML
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceContainer,
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.LaptopMac,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.secondary,
                                    modifier = Modifier.size(22.dp),
                                )
                                Text(
                                    text = "Heavy bulk institutional setup is also available on the NoteKoi Web Console.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }
        }

        // =====================================================================
        // SECTION 2: CONTINUE READING / RECENT UPLOADS CAROUSEL
        // =====================================================================
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = if (isTeacher) "Recent uploads" else "Continue reading",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                )

                if (recent.isNotEmpty()) {
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        contentPadding = PaddingValues(horizontal = 2.dp),
                    ) {
                        items(recent, key = { it.resourceId }) { item ->
                            NoteKoiContinueReadingCard(
                                title = item.title,
                                courseLabel = item.courseName,
                                versionLabel = "p.${item.lastPage + 1}/${item.totalPages}",
                                isProtected = item.isProtected,
                                statusLabel = "Saved offline",
                                statusIcon = Icons.Outlined.DownloadDone,
                                onClick = { onOpenResource(item.resourceId) },
                            )
                        }
                    }
                } else {
                    // Clean Empty State when user hasn't opened anything yet
                    Surface(
                        color = MaterialTheme.colorScheme.surfaceContainer,
                        shape = RoundedCornerShape(20.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier.padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.size(44.dp),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Outlined.AutoStories,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(24.dp),
                                    )
                                }
                            }
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(2.dp),
                            ) {
                                Text(
                                    text = "No recent notes",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                )
                                Text(
                                    text = "Open any lecture slides or notes from the Library to resume reading here.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }
        }

        // =====================================================================
        // SECTION 3: PRIMARY TASK LIST / FEEDS
        // =====================================================================
        if (isPlatformAdmin || isSubAdmin) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = if (isPlatformAdmin) "Recent platform activity" else "Recent college governance",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        defaultActivities.forEach { act ->
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceContainer,
                                shape = RoundedCornerShape(18.dp),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Row(
                                    modifier = Modifier.padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    Surface(
                                        color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier.size(38.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Icon(
                                                imageVector = Icons.Outlined.CheckCircle,
                                                contentDescription = null,
                                                tint = MaterialTheme.colorScheme.primary,
                                                modifier = Modifier.size(20.dp),
                                            )
                                        }
                                    }
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(2.dp),
                                    ) {
                                        Text(
                                            text = act.title,
                                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                        )
                                        Text(
                                            text = act.meta,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            // Student / Teacher / CR Current-Semester Courses List
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = if (isTeacher) "My linked courses" else "Semester 5 courses",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        TextButton(
                            onClick = onOpenLibrary,
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        ) {
                            Text(
                                text = "See all",
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        defaultCourses.forEach { course ->
                            NoteKoiCourseCard(
                                codeLabel = course.code,
                                title = course.name,
                                subtitle = "${course.teacherOrDept} • ${course.fileCount} files",
                                fileCount = course.fileCount,
                                onClick = onOpenLibrary,
                            )
                        }
                    }
                }
            }
        }
    }
}

// =============================================================================
// ANDROID STUDIO PREVIEWS
// =============================================================================

@Preview(
    name = "Home - Student (Warm Paper Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun HomeStudentLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        HomeContent(
            session = SessionState.Guest,
            recent = listOf(
                ReadingProgressEntity("r1", "Graph Algorithms — Sir's Slides", "CSE-3101", "application/pdf", true, 3, 18, System.currentTimeMillis()),
                ReadingProgressEntity("r2", "Operating Systems Lab Manual", "CSE-3103", "application/pdf", false, 5, 24, System.currentTimeMillis()),
            ),
            failedUpload = null,
            onOpenSavedOffline = {},
            onOpenResubmit = {},
            onOpenResource = {},
            onOpenLibrary = {},
            onOpenReview = {},
            onOpenAdmin = {},
            onRetryUpload = {},
            onDismissFailedUpload = {},
        )
    }
}

@Preview(
    name = "Home - CR Moderator (Pine Charcoal Dark)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun HomeCrDarkPreview() {
    val crSession = SessionState.Authenticated(
        user = com.notekoi.core.model.MeResponse(
            id = "u1",
            name = "Arafat Rahman",
            email = "arafat.cse23@rc.edu.bd",
            type = UserType.STUDENT,
            accountStatus = com.notekoi.core.model.AccountStatus.ACTIVE,
            roles = listOf(
                com.notekoi.core.model.PublicRole(
                    id = "r1",
                    role = UserRoleType.CR,
                    scope = com.notekoi.core.model.RoleScope.DEPARTMENT_SESSION,
                ),
            ),
            profile = null,
        ),
        isOffline = false,
    )
    NoteKoiTheme(darkTheme = true) {
        HomeContent(
            session = crSession,
            recent = emptyList(),
            failedUpload = null,
            onOpenSavedOffline = {},
            onOpenResubmit = {},
            onOpenResource = {},
            onOpenLibrary = {},
            onOpenReview = {},
            onOpenAdmin = {},
            onRetryUpload = {},
            onDismissFailedUpload = {},
        )
    }
}

@Preview(
    name = "Home - Offline Mode (Warm Paper Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun HomeOfflinePreview() {
    val offlineSession = SessionState.Authenticated(
        user = com.notekoi.core.model.MeResponse(
            id = "u1",
            name = "Arafat Rahman",
            email = "arafat.cse23@rc.edu.bd",
            type = UserType.STUDENT,
            accountStatus = com.notekoi.core.model.AccountStatus.ACTIVE,
            roles = emptyList(),
            profile = null,
        ),
        isOffline = true,
    )
    NoteKoiTheme(darkTheme = false) {
        HomeContent(
            session = offlineSession,
            recent = listOf(
                ReadingProgressEntity("r1", "Graph Algorithms — Sir's Slides", "CSE-3101", "application/pdf", true, 3, 18, System.currentTimeMillis()),
            ),
            failedUpload = null,
            onOpenSavedOffline = {},
            onOpenResubmit = {},
            onOpenResource = {},
            onOpenLibrary = {},
            onOpenReview = {},
            onOpenAdmin = {},
            onRetryUpload = {},
            onDismissFailedUpload = {},
        )
    }
}

@Preview(
    name = "Home - Rejected & Failed Upload (Warm Paper Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun HomeRejectedAndFailedPreview() {
    val rejectedSession = SessionState.Authenticated(
        user = com.notekoi.core.model.MeResponse(
            id = "u1",
            name = "Arafat Rahman",
            email = "arafat.cse23@rc.edu.bd",
            type = UserType.STUDENT,
            accountStatus = com.notekoi.core.model.AccountStatus.ACTIVE,
            roles = emptyList(),
            profile = com.notekoi.core.model.UserProfileView(
                kind = "student",
                id = "p1",
                college = com.notekoi.core.model.EntityRef("col1", "Rajshahi College"),
                regNo = "2303018",
                verificationStatus = ProfileVerificationStatus.REJECTED,
                rejectedReason = "RegNo (2303018) does not match CSE 2023-24 batch roster.",
            ),
        ),
        isOffline = false,
    )
    val dummyRetryData = androidx.work.Data.Builder().putString(UploadWorker.KEY_TITLE, "Algorithms_Review.pdf").build()
    val failed = FailedUploadBanner("Algorithms_Review.pdf", "Network connection dropped during chunk transmission.", dummyRetryData)

    NoteKoiTheme(darkTheme = false) {
        HomeContent(
            session = rejectedSession,
            recent = emptyList(),
            failedUpload = failed,
            onOpenSavedOffline = {},
            onOpenResubmit = {},
            onOpenResource = {},
            onOpenLibrary = {},
            onOpenReview = {},
            onOpenAdmin = {},
            onRetryUpload = {},
            onDismissFailedUpload = {},
        )
    }
}
