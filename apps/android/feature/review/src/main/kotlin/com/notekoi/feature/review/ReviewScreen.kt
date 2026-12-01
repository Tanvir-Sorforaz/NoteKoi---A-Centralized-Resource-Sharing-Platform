package com.notekoi.feature.review

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.FactCheck
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.model.*
import com.notekoi.core.network.*
import com.notekoi.core.ui.components.NoteKoiEmptyState
import com.notekoi.core.ui.components.NoteKoiLoadingState
import com.notekoi.core.ui.components.ProtectedBadge
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale
import javax.inject.Inject

data class ReviewUiState(
    val queue: List<ResourceListItem> = emptyList(),
    val history: List<ModerationHistoryItem> = emptyList(),
    val pendingStudents: List<VerificationCandidateItem> = emptyList(),
    val batchStudents: List<BatchStudentItem> = emptyList(),
    val pendingTeachers: List<VerificationCandidateItem> = emptyList(),
    val activeRoles: List<RoleAssignmentItem> = emptyList(),
    val reports: List<ReportItem> = emptyList(),
    val deletions: List<DeletionRequestItem> = emptyList(),
    val escalations: List<EscalationItem> = emptyList(),
    val isLoading: Boolean = false,
    val message: String? = null,
)

@HiltViewModel
class ReviewViewModel @Inject constructor(
    val api: NoteKoiApi,
    private val sessionManager: SessionManager,
) : ViewModel() {

    private val _uiState = MutableStateFlow(ReviewUiState())
    val uiState: StateFlow<ReviewUiState> = _uiState.asStateFlow()

    fun isSubAdmin(): Boolean {
        val user = (sessionManager.state.value as? SessionState.Authenticated)?.user ?: return false
        return user.roles.any { it.role == UserRoleType.SUB_ADMIN }
    }

    fun load() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            val subAdmin = isSubAdmin()
            if (subAdmin) {
                val teachers = runCatching { api.listPendingTeachers().data }.getOrDefault(emptyList())
                val roles = runCatching { api.listRoles().data }.getOrDefault(emptyList())
                val reports = runCatching { api.listReports().data }.getOrDefault(emptyList())
                val deletions = runCatching { api.listDeletionRequests().data }.getOrDefault(emptyList())
                val escalations = runCatching { api.listEscalations().data }.getOrDefault(emptyList())
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        pendingTeachers = teachers,
                        activeRoles = roles,
                        reports = reports,
                        deletions = deletions,
                        escalations = escalations,
                    )
                }
            } else {
                val queue = runCatching { api.listModerationQueue().data }.getOrDefault(emptyList())
                val history = runCatching { api.listModerationHistory().data }.getOrDefault(emptyList())
                val students = runCatching { api.listPendingStudents().data }.getOrDefault(emptyList())
                val batchStudents = runCatching { api.listBatchStudents().data }.getOrDefault(emptyList())
                val reports = runCatching { api.listReports().data }.getOrDefault(emptyList())
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        queue = queue,
                        history = history,
                        pendingStudents = students,
                        batchStudents = batchStudents,
                        reports = reports,
                    )
                }
            }
        }
    }

    fun claimReview(id: String) = runAction { api.openModeration(id) }
    fun approveResource(id: String) = runAction { api.approveResource(id) }
    fun rejectResource(id: String, reason: String) = runAction { api.rejectResource(id, ReasonRequest(reason)) }
    fun approveStudent(profileId: String) = runAction { api.approveStudent(profileId) }
    fun rejectStudent(profileId: String, reason: String) = runAction { api.rejectStudent(profileId, ReasonRequest(reason)) }
    fun approveTeacher(profileId: String, departments: List<String>? = null) {
        viewModelScope.launch {
            departments?.let { depts ->
                runCatching { api.assignTeacherDepartments(profileId, AssignTeacherDepartmentsRequest(depts)) }
            }
            runAction { api.approveTeacher(profileId) }
        }
    }
    fun rejectTeacher(profileId: String, reason: String) = runAction { api.rejectTeacher(profileId, ReasonRequest(reason)) }
    fun resolveReport(id: String) = runAction { api.resolveReport(id) }
    fun dismissReport(id: String) = runAction { api.dismissReport(id) }
    fun escalateReport(reportId: String, reason: String) = runAction {
        api.createEscalation(CreateEscalationRequest(reportId = reportId, reason = reason))
    }
    fun approveDeletion(id: String) = runAction { api.approveDeletionRequest(id) }
    fun denyDeletion(id: String) = runAction { api.denyDeletionRequest(id) }
    fun decideEscalation(id: String, decision: String, reason: String?) = runAction {
        api.decideEscalation(id, DecideEscalationRequest(decision = decision, reason = reason))
    }
    fun appointCr(userId: String, collegeId: String, departmentId: String, sessionId: String, role: String) = runAction {
        api.appointCr(AppointCrRequest(userId, collegeId, departmentId, sessionId, role))
    }
    fun revokeRole(roleId: String, reason: String) = runAction { api.revokeRole(roleId, ReasonRequest(reason)) }

    fun clearMessage() {
        _uiState.update { it.copy(message = null) }
    }

    private fun runAction(block: suspend () -> Any) {
        viewModelScope.launch {
            runCatching { block() }
                .onSuccess { res ->
                    val msg = (res as? ApiEnvelope<*>)?.message ?: "Action completed successfully"
                    _uiState.update { it.copy(message = msg) }
                    load()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(message = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }
}

@Composable
fun ReviewScreen(
    onOpenResource: (String) -> Unit,
    initialSection: Int = 0,
    forceSubAdmin: Boolean? = null,
    viewModel: ReviewViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val isSubAdmin = forceSubAdmin ?: remember { viewModel.isSubAdmin() }

    LaunchedEffect(Unit) {
        viewModel.load()
    }

    ReviewContent(
        isSubAdmin = isSubAdmin,
        state = state,
        initialSection = initialSection,
        onRefresh = viewModel::load,
        onClearMessage = viewModel::clearMessage,
        onOpenResource = onOpenResource,
        onClaimReview = viewModel::claimReview,
        onApproveResource = viewModel::approveResource,
        onRejectResource = viewModel::rejectResource,
        onApproveStudent = viewModel::approveStudent,
        onRejectStudent = viewModel::rejectStudent,
        onApproveTeacher = viewModel::approveTeacher,
        onRejectTeacher = viewModel::rejectTeacher,
        onResolveReport = viewModel::resolveReport,
        onDismissReport = viewModel::dismissReport,
        onEscalateReport = viewModel::escalateReport,
        onApproveDeletion = viewModel::approveDeletion,
        onDenyDeletion = viewModel::denyDeletion,
        onDecideEscalation = viewModel::decideEscalation,
        onAppointCr = viewModel::appointCr,
        onRevokeRole = viewModel::revokeRole,
        api = viewModel.api,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReviewContent(
    isSubAdmin: Boolean,
    state: ReviewUiState,
    onRefresh: () -> Unit,
    onClearMessage: () -> Unit,
    onOpenResource: (String) -> Unit,
    onClaimReview: (String) -> Unit,
    onApproveResource: (String) -> Unit,
    onRejectResource: (String, String) -> Unit,
    onApproveStudent: (String) -> Unit,
    onRejectStudent: (String, String) -> Unit,
    onApproveTeacher: (String, List<String>?) -> Unit,
    onRejectTeacher: (String, String) -> Unit,
    onResolveReport: (String) -> Unit,
    onDismissReport: (String) -> Unit,
    onEscalateReport: (String, String) -> Unit,
    onApproveDeletion: (String) -> Unit,
    onDenyDeletion: (String) -> Unit,
    onDecideEscalation: (String, String, String?) -> Unit,
    onAppointCr: (String, String, String, String, String) -> Unit,
    onRevokeRole: (String, String) -> Unit,
    initialSection: Int = 0,
    api: NoteKoiApi? = null,
) {
    var selectedTab by remember(initialSection, isSubAdmin) { mutableIntStateOf(initialSection.coerceIn(0, 2)) }
    var rejectTarget by remember { mutableStateOf<Triple<String, String, (String) -> Unit>?>(null) }
    var escalateTarget by remember { mutableStateOf<String?>(null) }
    var teacherVerifyTarget by remember { mutableStateOf<VerificationCandidateItem?>(null) }

    rejectTarget?.let { (type, title, onConfirm) ->
        RejectReasonBottomSheet(
            title = "Reject $type",
            targetName = title,
            onConfirm = { reason ->
                onConfirm(reason)
                rejectTarget = null
            },
            onDismiss = { rejectTarget = null },
        )
    }

    escalateTarget?.let { reportId ->
        EscalateReasonBottomSheet(
            onConfirm = { reason ->
                onEscalateReport(reportId, reason)
                escalateTarget = null
            },
            onDismiss = { escalateTarget = null },
        )
    }

    teacherVerifyTarget?.let { teacher ->
        TeacherVerifyBottomSheet(
            teacher = teacher,
            onApprove = { depts ->
                onApproveTeacher(teacher.profileId, depts)
                teacherVerifyTarget = null
            },
            onReject = {
                teacherVerifyTarget = null
                rejectTarget = Triple("Teacher", teacher.name) { r -> onRejectTeacher(teacher.profileId, r) }
            },
            onDismiss = { teacherVerifyTarget = null },
        )
    }

    val crTabs = listOf(
        "Queue (${state.queue.size})",
        "Students (${state.pendingStudents.size})",
        "Reports (${state.reports.size})",
    )
    val subAdminTabs = listOf(
        "Teachers (${state.pendingTeachers.size})",
        "Roles (${state.activeRoles.size})",
        "Resolution (${state.reports.size + state.deletions.size + state.escalations.size})",
    )
    val tabs = if (isSubAdmin) subAdminTabs else crTabs

    Column(modifier = Modifier.fillMaxSize()) {
        PrimaryTabRow(
            selectedTabIndex = selectedTab.coerceIn(0, tabs.size - 1),
            containerColor = MaterialTheme.colorScheme.surface,
            contentColor = MaterialTheme.colorScheme.primary,
        ) {
            tabs.forEachIndexed { idx, title ->
                Tab(
                    selected = selectedTab == idx,
                    onClick = { selectedTab = idx },
                    text = {
                        Text(
                            text = title,
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            maxLines = 1,
                        )
                    },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                )
            }
        }

        state.message?.let { msg ->
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                shape = RoundedCornerShape(12.dp),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = msg,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier.weight(1f),
                    )
                    IconButton(onClick = onClearMessage, modifier = Modifier.size(24.dp)) {
                        Icon(Icons.Outlined.Close, contentDescription = "Dismiss", modifier = Modifier.size(16.dp))
                    }
                }
            }
        }

        if (state.isLoading) {
            NoteKoiLoadingState("Loading review hub...")
            return@Column
        }

        if (!isSubAdmin) {
            when (selectedTab) {
                0 -> CrQueueSubTab(
                    queue = state.queue,
                    history = state.history,
                    onOpenResource = onOpenResource,
                    onClaimReview = onClaimReview,
                    onApprove = onApproveResource,
                    onReject = { item ->
                        rejectTarget = Triple("Upload", item.title) { r -> onRejectResource(item.id, r) }
                    },
                )
                1 -> CrStudentsSubTab(
                    pendingStudents = state.pendingStudents,
                    batchStudents = state.batchStudents,
                    onApprove = onApproveStudent,
                    onReject = { student ->
                        rejectTarget = Triple("Student", student.name) { r -> onRejectStudent(student.profileId, r) }
                    },
                )
                2 -> CrReportsSubTab(
                    reports = state.reports,
                    onOpenResource = onOpenResource,
                    onResolve = onResolveReport,
                    onDismiss = onDismissReport,
                    onEscalate = { reportId -> escalateTarget = reportId },
                )
            }
        } else {
            when (selectedTab) {
                0 -> SubAdminTeachersSubTab(
                    pendingTeachers = state.pendingTeachers,
                    onOpenTeacherVerify = { teacher -> teacherVerifyTarget = teacher },
                )
                1 -> SubAdminRolesSubTab(
                    roles = state.activeRoles,
                    onAppointCr = onAppointCr,
                    onRevoke = { role ->
                        rejectTarget = Triple("Role", role.name) { r -> onRevokeRole(role.id, r) }
                    },
                    api = api,
                )
                2 -> SubAdminResolutionSubTab(
                    reports = state.reports,
                    deletions = state.deletions,
                    escalations = state.escalations,
                    onOpenResource = onOpenResource,
                    onResolveReport = onResolveReport,
                    onDismissReport = onDismissReport,
                    onApproveDeletion = onApproveDeletion,
                    onDenyDeletion = onDenyDeletion,
                    onDecideEscalation = onDecideEscalation,
                )
            }
        }
    }
}

// =============================================================================
// CR / Co-CR: QUEUE SUB-TAB (Pending | History)
// =============================================================================
@Composable
private fun CrQueueSubTab(
    queue: List<ResourceListItem>,
    history: List<ModerationHistoryItem>,
    onOpenResource: (String) -> Unit,
    onClaimReview: (String) -> Unit,
    onApprove: (String) -> Unit,
    onReject: (ResourceListItem) -> Unit,
) {
    var segment by remember { mutableIntStateOf(0) }

    Column(modifier = Modifier.fillMaxSize()) {
        SegmentedControlRow(
            items = listOf("Pending (${queue.size})", "History (${history.size})"),
            selectedIndex = segment,
            onSelect = { segment = it },
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
        )

        if (segment == 0) {
            if (queue.isEmpty()) {
                NoteKoiEmptyState(
                    title = "Moderation queue clear",
                    description = "All student uploads for your batch have been reviewed.",
                    icon = Icons.AutoMirrored.Outlined.FactCheck,
                    actionLabel = "View History",
                    onAction = { segment = 1 },
                )
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(queue, key = { it.id }) { item ->
                        Card(
                            shape = RoundedCornerShape(20.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = item.title,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            color = MaterialTheme.colorScheme.onSurface,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = "By ${item.uploader.name}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                    IconButton(
                                        onClick = { onOpenResource(item.id) },
                                        modifier = Modifier.size(36.dp),
                                    ) {
                                        Icon(
                                            Icons.AutoMirrored.Outlined.OpenInNew,
                                            contentDescription = "Preview",
                                            tint = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.size(20.dp),
                                        )
                                    }
                                }

                                Text(
                                    text = "${item.course.name} • ${item.category ?: "General"} • ${item.mimeType?.substringAfterLast('/')?.uppercase() ?: "FILE"} ${formatFileSize(item.sizeBytes)} • ${item.createdAt.take(10)}",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.primary,
                                )

                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    val inReview = item.state == ResourceState.IN_REVIEW
                                    Surface(
                                        color = if (inReview) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.tertiaryContainer.copy(alpha = 0.5f),
                                        shape = RoundedCornerShape(8.dp),
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        ) {
                                            Icon(
                                                imageVector = if (inReview) Icons.Outlined.Visibility else Icons.Outlined.HourglassTop,
                                                contentDescription = null,
                                                tint = if (inReview) MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.onTertiaryContainer,
                                                modifier = Modifier.size(14.dp),
                                            )
                                            Spacer(Modifier.width(4.dp))
                                            Text(
                                                text = if (inReview) "In review" else "Pending",
                                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                                                color = if (inReview) MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.onTertiaryContainer,
                                            )
                                        }
                                    }
                                    if (item.isProtected) {
                                        ProtectedBadge()
                                    }
                                }

                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { onOpenResource(item.id) },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Preview")
                                        }
                                        if (item.state == ResourceState.PENDING) {
                                            OutlinedButton(
                                                onClick = { onClaimReview(item.id) },
                                                shape = RoundedCornerShape(999.dp),
                                                modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                            ) {
                                                Text("Claim")
                                            }
                                        }
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { onReject(item) },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.error),
                                            modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Reject")
                                        }
                                        Button(
                                            onClick = { onApprove(item.id) },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Approve")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            if (history.isEmpty()) {
                NoteKoiEmptyState(
                    title = "No moderation history",
                    description = "Completed moderation decisions will appear here.",
                    icon = Icons.AutoMirrored.Outlined.FactCheck,
                )
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(history, key = { it.id }) { h ->
                        Card(
                            shape = RoundedCornerShape(20.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Text(
                                        text = h.title,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        modifier = Modifier.weight(1f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = h.decidedAt.take(10),
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Text(
                                    text = "By ${h.uploader.name} • ${h.course.name}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                val isApproved = h.decision == "APPROVED"
                                Surface(
                                    color = if (isApproved) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.errorContainer,
                                    shape = RoundedCornerShape(8.dp),
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    ) {
                                        Icon(
                                            imageVector = if (isApproved) Icons.Default.Check else Icons.Outlined.Close,
                                            contentDescription = null,
                                            tint = if (isApproved) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
                                            modifier = Modifier.size(14.dp),
                                        )
                                        Spacer(Modifier.width(4.dp))
                                        Text(
                                            text = if (isApproved) "Approved" else "Rejected",
                                            style = NoteKoiMonoStyle.copy(fontSize = 11.sp, fontWeight = FontWeight.Bold),
                                            color = if (isApproved) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
                                        )
                                    }
                                }
                                if (!h.reason.isNullOrBlank()) {
                                    Text(
                                        text = "Reason: ${h.reason}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.error,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// =============================================================================
// CR / Co-CR: STUDENTS SUB-TAB (Pending | Batch directory)
// =============================================================================
@Composable
private fun CrStudentsSubTab(
    pendingStudents: List<VerificationCandidateItem>,
    batchStudents: List<BatchStudentItem>,
    onApprove: (String) -> Unit,
    onReject: (VerificationCandidateItem) -> Unit,
) {
    var segment by remember { mutableIntStateOf(0) }
    var searchQuery by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize()) {
        SegmentedControlRow(
            items = listOf("Pending (${pendingStudents.size})", "Batch directory"),
            selectedIndex = segment,
            onSelect = { segment = it },
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
        )

        if (segment == 0) {
            if (pendingStudents.isEmpty()) {
                NoteKoiEmptyState(
                    title = "No pending registrations",
                    description = "All student registrations for your batch have been verified.",
                    icon = Icons.AutoMirrored.Outlined.FactCheck,
                    actionLabel = "Open Batch directory",
                    onAction = { segment = 1 },
                )
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(pendingStudents, key = { it.profileId }) { student ->
                        Card(
                            shape = RoundedCornerShape(20.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = student.name,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    )
                                    student.registeredAt?.take(10)?.let {
                                        Text(text = it, style = NoteKoiMonoStyle.copy(fontSize = 12.sp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Surface(
                                        color = MaterialTheme.colorScheme.primaryContainer,
                                        shape = RoundedCornerShape(6.dp),
                                    ) {
                                        Text(
                                            text = "Reg: ${student.regNo ?: "—"}",
                                            style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        )
                                    }
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        text = student.email,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    OutlinedButton(
                                        onClick = { onReject(student) },
                                        shape = RoundedCornerShape(999.dp),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.error),
                                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Reject")
                                    }
                                    Button(
                                        onClick = { onApprove(student.profileId) },
                                        shape = RoundedCornerShape(999.dp),
                                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Approve")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search verified students or RegNo...") },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
                    .defaultMinSize(minHeight = 48.dp),
                singleLine = true,
            )

            val filtered = batchStudents.filter {
                it.name.contains(searchQuery, ignoreCase = true) ||
                    (it.regNo?.contains(searchQuery, ignoreCase = true) == true)
            }

            if (filtered.isEmpty()) {
                NoteKoiEmptyState(
                    title = "No students matched",
                    description = "Clear your search to view all verified batch members.",
                    icon = Icons.Outlined.SearchOff,
                    actionLabel = "Clear search",
                    onAction = { searchQuery = "" },
                )
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    items(filtered, key = { it.profileId }) { student ->
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            color = MaterialTheme.colorScheme.surfaceContainerLowest,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = student.name,
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    )
                                    Text(
                                        text = "Reg ${student.regNo ?: "—"} • ${student.role}",
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Surface(
                                    color = MaterialTheme.colorScheme.primaryContainer,
                                    shape = RoundedCornerShape(999.dp),
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    ) {
                                        Icon(Icons.Default.Check, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(12.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Verified", style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onPrimaryContainer)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// =============================================================================
// CR / Co-CR: REPORTS SUB-TAB
// =============================================================================
@Composable
private fun CrReportsSubTab(
    reports: List<ReportItem>,
    onOpenResource: (String) -> Unit,
    onResolve: (String) -> Unit,
    onDismiss: (String) -> Unit,
    onEscalate: (String) -> Unit,
) {
    if (reports.isEmpty()) {
        NoteKoiEmptyState(
            title = "No open batch reports",
            description = "All reported resources in your batch have been resolved.",
            icon = Icons.AutoMirrored.Outlined.FactCheck,
        )
        return
    }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 80.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        items(reports, key = { it.id }) { rep ->
            Card(
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            shape = RoundedCornerShape(6.dp),
                        ) {
                            Text(
                                text = rep.resource?.course?.name ?: "COURSE",
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSecondaryContainer,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            )
                        }
                        Text(
                            text = rep.createdAt.take(10),
                            style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }

                    Text(
                        text = rep.resource?.title ?: "Resource #${rep.resourceId.take(8)}",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    )

                    rep.reporter?.name?.let {
                        Text(
                            text = "Reported by $it",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }

                    Surface(
                        color = MaterialTheme.colorScheme.surfaceContainer,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            text = "\"${rep.reason}\"",
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.padding(12.dp),
                        )
                    }

                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            OutlinedButton(
                                onClick = { onOpenResource(rep.resourceId) },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                            ) {
                                Text("Open")
                            }
                            Button(
                                onClick = { onResolve(rep.id) },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                            ) {
                                Text("Resolve")
                            }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            OutlinedButton(
                                onClick = { onDismiss(rep.id) },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                            ) {
                                Text("Dismiss")
                            }
                            OutlinedButton(
                                onClick = { onEscalate(rep.id) },
                                shape = RoundedCornerShape(999.dp),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.tertiary),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.tertiary),
                                modifier = Modifier.weight(1.2f).defaultMinSize(minHeight = 48.dp),
                            ) {
                                Text("Escalate")
                            }
                        }
                    }
                }
            }
        }
    }
}

// =============================================================================
// SUB ADMIN: TEACHERS SUB-TAB
// =============================================================================
@Composable
private fun SubAdminTeachersSubTab(
    pendingTeachers: List<VerificationCandidateItem>,
    onOpenTeacherVerify: (VerificationCandidateItem) -> Unit,
) {
    if (pendingTeachers.isEmpty()) {
        NoteKoiEmptyState(
            title = "No pending teacher signups",
            description = "All teacher accounts at your college have been verified.",
            icon = Icons.AutoMirrored.Outlined.FactCheck,
        )
        return
    }

    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 80.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        items(pendingTeachers, key = { it.profileId }) { teacher ->
            Card(
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onOpenTeacherVerify(teacher) },
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = teacher.name,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            )
                            Text(
                                text = teacher.email,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Icon(
                            imageVector = Icons.Outlined.ChevronRight,
                            contentDescription = "Review",
                            tint = MaterialTheme.colorScheme.primary,
                        )
                    }

                    if (teacher.departments.isNotEmpty()) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "Requested:",
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            teacher.departments.forEach { d ->
                                Surface(
                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                    shape = RoundedCornerShape(6.dp),
                                ) {
                                    Text(
                                        text = d.name,
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                    )
                                }
                            }
                        }
                    }

                    teacher.registeredAt?.take(10)?.let {
                        Text(
                            text = "Submitted $it",
                            style = NoteKoiMonoStyle.copy(fontSize = 11.sp),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

// =============================================================================
// SUB ADMIN: ROLES SUB-TAB
// =============================================================================
@Composable
private fun SubAdminRolesSubTab(
    roles: List<RoleAssignmentItem>,
    onAppointCr: (userId: String, collegeId: String, departmentId: String, sessionId: String, role: String) -> Unit,
    onRevoke: (RoleAssignmentItem) -> Unit,
    api: NoteKoiApi? = null,
) {
    var showAppointSheet by remember { mutableStateOf(false) }

    if (showAppointSheet) {
        AppointCrBottomSheet(
            onDismiss = { showAppointSheet = false },
            onAppointCr = onAppointCr,
            api = api,
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Appointed Roles (${roles.size})",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
            Button(
                onClick = { showAppointSheet = true },
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Appoint CR / Co-CR")
            }
        }

        if (roles.isEmpty()) {
            NoteKoiEmptyState(
                title = "No active appointed roles",
                description = "Appointed CR and Co-CR roles will appear here.",
                icon = Icons.Outlined.Security,
            )
        } else {
            LazyColumn(
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(roles, key = { it.id }) { role ->
                    Card(
                        shape = RoundedCornerShape(20.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = role.name,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    )
                                    Text(
                                        text = "${role.department?.name ?: "Dept"} • ${role.session?.name ?: "Session"}",
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                val isCr = role.role == UserRoleType.CR
                                Surface(
                                    color = if (isCr) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.secondaryContainer,
                                    shape = RoundedCornerShape(8.dp),
                                ) {
                                    Text(
                                        text = if (isCr) "CR" else "Co-CR",
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                        color = if (isCr) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSecondaryContainer,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = "Assigned ${role.assignedAt.take(10)}",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                OutlinedButton(
                                    onClick = { onRevoke(role) },
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error),
                                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                ) {
                                    Text("Revoke")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AppointCrBottomSheet(
    onDismiss: () -> Unit,
    onAppointCr: (userId: String, collegeId: String, departmentId: String, sessionId: String, role: String) -> Unit,
    api: NoteKoiApi? = null,
) {
    var userId by remember { mutableStateOf("") }
    var selectedCollegeId by remember { mutableStateOf("") }
    var selectedDepartmentId by remember { mutableStateOf("") }
    var selectedSessionId by remember { mutableStateOf("") }
    var selectedRole by remember { mutableStateOf("CR") }

    var colleges by remember { mutableStateOf<List<EntityRef>>(emptyList()) }
    var departments by remember { mutableStateOf<List<EntityRef>>(emptyList()) }
    var sessions by remember { mutableStateOf<List<EntityRef>>(emptyList()) }
    var batchStudents by remember { mutableStateOf<List<BatchStudentItem>>(emptyList()) }

    LaunchedEffect(Unit) {
        if (api != null) {
            colleges = runCatching { api.listColleges().data }.getOrDefault(emptyList())
            batchStudents = runCatching { api.listBatchStudents().data }.getOrDefault(emptyList())
        }
    }

    LaunchedEffect(selectedCollegeId) {
        if (api != null && selectedCollegeId.isNotBlank()) {
            departments = runCatching { api.listCollegeDepartments(selectedCollegeId).data }.getOrDefault(emptyList())
            selectedDepartmentId = ""
            selectedSessionId = ""
            sessions = emptyList()
        }
    }

    LaunchedEffect(selectedDepartmentId) {
        if (api != null && selectedDepartmentId.isNotBlank()) {
            sessions = runCatching { api.listDepartmentSessions(selectedDepartmentId).data }.getOrDefault(emptyList())
            selectedSessionId = ""
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 32.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(
                text = "Appoint CR / Co-CR",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            )
            Text(
                text = "Select student and institutional scope to appoint a new CR or Co-CR.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            if (batchStudents.isNotEmpty()) {
                Text("Select Student", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(batchStudents) { st ->
                        val sel = userId == st.profileId
                        FilterChip(
                            selected = sel,
                            onClick = { userId = st.profileId },
                            label = { Text("${st.name}${st.regNo?.let { " ($it)" } ?: ""}") },
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
            } else {
                OutlinedTextField(
                    value = userId,
                    onValueChange = { userId = it },
                    label = { Text("Student User ID") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Text("Role Type", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = selectedRole == "CR",
                    onClick = { selectedRole = "CR" },
                    label = { Text("CR (Primary)") },
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                )
                FilterChip(
                    selected = selectedRole == "CO_CR",
                    onClick = { selectedRole = "CO_CR" },
                    label = { Text("Co-CR") },
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                )
            }

            if (colleges.isNotEmpty()) {
                Text("Select College", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(colleges) { col ->
                        FilterChip(
                            selected = selectedCollegeId == col.id,
                            onClick = { selectedCollegeId = col.id },
                            label = { Text(col.name) },
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
            } else {
                OutlinedTextField(
                    value = selectedCollegeId,
                    onValueChange = { selectedCollegeId = it },
                    label = { Text("College ID") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            if (departments.isNotEmpty()) {
                Text("Select Department", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(departments) { dep ->
                        FilterChip(
                            selected = selectedDepartmentId == dep.id,
                            onClick = { selectedDepartmentId = dep.id },
                            label = { Text(dep.name) },
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
            } else if (selectedCollegeId.isNotBlank()) {
                OutlinedTextField(
                    value = selectedDepartmentId,
                    onValueChange = { selectedDepartmentId = it },
                    label = { Text("Department ID") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            if (sessions.isNotEmpty()) {
                Text("Select Session", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(sessions) { ses ->
                        FilterChip(
                            selected = selectedSessionId == ses.id,
                            onClick = { selectedSessionId = ses.id },
                            label = { Text(ses.name) },
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
            } else if (selectedDepartmentId.isNotBlank()) {
                OutlinedTextField(
                    value = selectedSessionId,
                    onValueChange = { selectedSessionId = it },
                    label = { Text("Session ID") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Button(
                onClick = {
                    onAppointCr(userId, selectedCollegeId, selectedDepartmentId, selectedSessionId, selectedRole)
                    onDismiss()
                },
                enabled = userId.isNotBlank() && selectedCollegeId.isNotBlank() && selectedDepartmentId.isNotBlank() && selectedSessionId.isNotBlank(),
                modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = 52.dp),
            ) {
                Text("Appoint Role")
            }
        }
    }
}

// =============================================================================
// SUB ADMIN: RESOLUTION SUB-TAB (Reports | Deletions | Escalations)
// =============================================================================
@Composable
private fun SubAdminResolutionSubTab(
    reports: List<ReportItem>,
    deletions: List<DeletionRequestItem>,
    escalations: List<EscalationItem>,
    onOpenResource: (String) -> Unit,
    onResolveReport: (String) -> Unit,
    onDismissReport: (String) -> Unit,
    onApproveDeletion: (String) -> Unit,
    onDenyDeletion: (String) -> Unit,
    onDecideEscalation: (String, String, String?) -> Unit,
) {
    var filterType by remember { mutableStateOf("ALL") }

    val filters = listOf("ALL", "REPORTS", "DELETIONS", "ESCALATIONS")

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            filters.forEach { f ->
                val selected = filterType == f
                FilterChip(
                    selected = selected,
                    onClick = { filterType = f },
                    label = { Text(f.lowercase().replaceFirstChar { it.uppercase() }) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                )
            }
        }

        val showReports = filterType == "ALL" || filterType == "REPORTS"
        val showDeletions = filterType == "ALL" || filterType == "DELETIONS"
        val showEscalations = filterType == "ALL" || filterType == "ESCALATIONS"

        val totalItems = (if (showReports) reports.size else 0) +
            (if (showDeletions) deletions.size else 0) +
            (if (showEscalations) escalations.size else 0)

        if (totalItems == 0) {
            NoteKoiEmptyState(
                title = "Resolution queue clear",
                description = "No open resolution items match this filter.",
                icon = Icons.AutoMirrored.Outlined.FactCheck,
                actionLabel = "Show all",
                onAction = { filterType = "ALL" },
            )
            return@Column
        }

        LazyColumn(
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (showReports) {
                items(reports, key = { "rep_${it.id}" }) { rep ->
                    ResolutionCard(
                        typeLabel = "REPORT",
                        typeColor = MaterialTheme.colorScheme.secondary,
                        date = rep.createdAt.take(10),
                        title = rep.resource?.title ?: "Report on #${rep.resourceId.take(8)}",
                        context = "Reported by ${rep.reporter?.name ?: "Student"}",
                        reason = rep.reason,
                        onOpen = { onOpenResource(rep.resourceId) },
                        onApprove = { onResolveReport(rep.id) },
                        onDismiss = { onDismissReport(rep.id) },
                        approveLabel = "Resolve",
                    )
                }
            }

            if (showDeletions) {
                items(deletions, key = { "del_${it.id}" }) { del ->
                    ResolutionCard(
                        typeLabel = "DELETION",
                        typeColor = MaterialTheme.colorScheme.error,
                        date = del.createdAt.take(10),
                        title = del.resource?.title ?: "Deletion Request #${del.resourceId.take(8)}",
                        context = "Requested by ${del.requester?.name ?: "User"}",
                        reason = del.reason,
                        onOpen = { onOpenResource(del.resourceId) },
                        onApprove = { onApproveDeletion(del.id) },
                        onDismiss = { onDenyDeletion(del.id) },
                        approveLabel = "Approve Delete",
                    )
                }
            }

            if (showEscalations) {
                items(escalations, key = { "esc_${it.id}" }) { esc ->
                    ResolutionCard(
                        typeLabel = "ESCALATION",
                        typeColor = MaterialTheme.colorScheme.tertiary,
                        date = esc.createdAt.take(10),
                        title = "CR Escalation on #${esc.resourceId.take(8)}",
                        context = "Status: ${esc.status}",
                        reason = esc.reason,
                        onOpen = { onOpenResource(esc.resourceId) },
                        onApprove = {
                            val decision = if (esc.reportId != null) "RESOLVED" else if (esc.deletionRequestId != null) "APPROVED" else "RESOLVED"
                            onDecideEscalation(esc.id, decision, null)
                        },
                        onDismiss = { onDecideEscalation(esc.id, "DISMISSED", null) },
                        approveLabel = "Uphold",
                    )
                }
            }
        }
    }
}

@Composable
private fun ResolutionCard(
    typeLabel: String,
    typeColor: Color,
    date: String,
    title: String,
    context: String,
    reason: String,
    onOpen: () -> Unit,
    onApprove: () -> Unit,
    onDismiss: () -> Unit,
    approveLabel: String,
) {
    Card(
        shape = RoundedCornerShape(20.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    color = typeColor.copy(alpha = 0.15f),
                    shape = RoundedCornerShape(6.dp),
                ) {
                    Text(
                        text = typeLabel,
                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                        color = typeColor,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                    )
                }
                Text(
                    text = date,
                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
            Text(
                text = context,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Surface(
                color = MaterialTheme.colorScheme.surfaceContainer,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "\"$reason\"",
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(12.dp),
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedButton(
                    onClick = onOpen,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Open")
                }
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Dismiss")
                }
                Button(
                    onClick = onApprove,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1.2f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text(approveLabel)
                }
            }
        }
    }
}

// =============================================================================
// REUSABLE BOTTOM SHEETS: REJECTION, ESCALATION, TEACHER VERIFICATION
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RejectReasonBottomSheet(
    title: String,
    targetName: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var reason by remember { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = "Provide a clear reason for rejecting \"$targetName\". This will be communicated directly to the user.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            OutlinedTextField(
                value = reason,
                onValueChange = { reason = it },
                label = { Text("Rejection reason (required)") },
                placeholder = { Text("e.g. Incomplete notes, blurry pages, or wrong course") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
                maxLines = 6,
                shape = RoundedCornerShape(16.dp),
                supportingText = {
                    Text(
                        text = if (reason.trim().length < 3) "Minimum 3 characters required" else "${reason.trim().length} characters",
                        style = NoteKoiMonoStyle.copy(fontSize = 11.sp),
                    )
                },
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
                Button(
                    onClick = { onConfirm(reason.trim()) },
                    enabled = reason.trim().length >= 3,
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError,
                    ),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Reject")
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EscalateReasonBottomSheet(
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var reason by remember { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Escalate to Sub Admin",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = "Forward this report to the College Sub Admin for higher-level resolution.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            OutlinedTextField(
                value = reason,
                onValueChange = { reason = it },
                label = { Text("Escalation note (required)") },
                placeholder = { Text("Explain why this report requires Sub Admin intervention...") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
                maxLines = 5,
                shape = RoundedCornerShape(16.dp),
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
                Button(
                    onClick = { onConfirm(reason.trim()) },
                    enabled = reason.trim().length >= 3,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Escalate")
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeacherVerifyBottomSheet(
    teacher: VerificationCandidateItem,
    onApprove: (List<String>) -> Unit,
    onReject: () -> Unit,
    onDismiss: () -> Unit,
) {
    val assignedDepts = remember { mutableStateListOf<String>().apply { addAll(teacher.departments.map { it.id }) } }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(
                text = "Teacher Verification",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            )

            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(teacher.name, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                    Text(teacher.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    teacher.registeredAt?.take(10)?.let {
                        Text("Registered: $it", style = NoteKoiMonoStyle.copy(fontSize = 11.sp), color = MaterialTheme.colorScheme.primary)
                    }
                }
            }

            Text(
                text = "Assign Department Scopes (1–10)",
                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                teacher.departments.forEach { dept ->
                    val selected = dept.id in assignedDepts
                    FilterChip(
                        selected = selected,
                        onClick = {
                            if (selected && assignedDepts.size > 1) {
                                assignedDepts.remove(dept.id)
                            } else if (!selected) {
                                assignedDepts.add(dept.id)
                            }
                        },
                        label = { Text(dept.name) },
                        leadingIcon = if (selected) { { Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp)) } } else null,
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = onReject,
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Reject")
                }
                Button(
                    onClick = { onApprove(assignedDepts.toList()) },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Approve")
                }
            }
        }
    }
}

@Composable
private fun SegmentedControlRow(
    items: List<String>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceContainer,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            items.forEachIndexed { idx, label ->
                val selected = selectedIndex == idx
                Surface(
                    color = if (selected) MaterialTheme.colorScheme.primary else Color.Transparent,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 40.dp)
                        .clickable { onSelect(idx) },
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) {
                        Text(
                            text = label,
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            color = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

private fun formatFileSize(bytes: Long?): String {
    if (bytes == null || bytes <= 0) return "—"
    if (bytes < 1024) return "$bytes B"
    val kb = bytes.toDouble() / 1024.0
    if (kb < 1024) return String.format(Locale.US, "%.1f KB", kb)
    val mb = kb / 1024.0
    return String.format(Locale.US, "%.1f MB", mb)
}

// =============================================================================
// ANDROID STUDIO PREVIEWS
// =============================================================================
@Preview(name = "CR Queue - Warm Paper (Light)", showBackground = true)
@Composable
fun ReviewCrQueueLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        ReviewContent(
            isSubAdmin = false,
            state = ReviewUiState(
                queue = listOf(
                    ResourceListItem(
                        id = "res-1",
                        title = "Algorithms & Data Structures Lecture Notes 01-05",
                        resourceType = "NOTES",
                        audience = AudienceType.COLLEGE,
                        isProtected = true,
                        state = ResourceState.PENDING,
                        uploaderType = UploaderType.STUDENT,
                        collegeId = "col-1",
                        createdAt = "2026-11-29T10:00:00Z",
                        updatedAt = "2026-11-29T10:00:00Z",
                        uploader = EntityRef(id = "u-1", name = "Tanvir Rahman"),
                        department = EntityRef(id = "d-1", name = "CSE"),
                        course = EntityRef(id = "c-1", name = "CSE-3101"),
                        category = "Lecture Notes",
                        sizeBytes = 2450000L,
                        mimeType = "application/pdf",
                    ),
                    ResourceListItem(
                        id = "res-2",
                        title = "Database Systems Midterm Review Slides",
                        resourceType = "SLIDES",
                        audience = AudienceType.COLLEGE,
                        isProtected = false,
                        state = ResourceState.IN_REVIEW,
                        uploaderType = UploaderType.STUDENT,
                        collegeId = "col-1",
                        createdAt = "2026-11-28T14:30:00Z",
                        updatedAt = "2026-11-28T14:30:00Z",
                        uploader = EntityRef(id = "u-2", name = "Fatima Zohra"),
                        department = EntityRef(id = "d-1", name = "CSE"),
                        course = EntityRef(id = "c-2", name = "CSE-3105"),
                        category = "Exam Prep",
                        sizeBytes = 5120000L,
                        mimeType = "application/pdf",
                    ),
                ),
            ),
            onRefresh = {},
            onClearMessage = {},
            onOpenResource = {},
            onClaimReview = {},
            onApproveResource = {},
            onRejectResource = { _, _ -> },
            onApproveStudent = {},
            onRejectStudent = { _, _ -> },
            onApproveTeacher = { _, _ -> },
            onRejectTeacher = { _, _ -> },
            onResolveReport = {},
            onDismissReport = {},
            onEscalateReport = { _, _ -> },
            onApproveDeletion = {},
            onDenyDeletion = {},
            onDecideEscalation = { _, _, _ -> },
            onAppointCr = { _, _, _, _, _ -> },
            onRevokeRole = { _, _ -> },
        )
    }
}

@Preview(name = "CR Students - Pine Charcoal (Dark)", showBackground = true)
@Composable
fun ReviewCrStudentsDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        ReviewContent(
            isSubAdmin = false,
            state = ReviewUiState(
                pendingStudents = listOf(
                    VerificationCandidateItem(
                        profileId = "prof-1",
                        userId = "usr-1",
                        name = "Naimur Rahman",
                        email = "naimur.cse22@fec.ac.bd",
                        regNo = "19203104",
                        verificationStatus = "PENDING_VERIFICATION",
                        registeredAt = "2026-11-29T08:00:00Z",
                    ),
                ),
                batchStudents = listOf(
                    BatchStudentItem(
                        profileId = "prof-2",
                        name = "Sadia Islam",
                        regNo = "19203105",
                        role = "STUDENT",
                    ),
                ),
            ),
            onRefresh = {},
            onClearMessage = {},
            onOpenResource = {},
            onClaimReview = {},
            onApproveResource = {},
            onRejectResource = { _, _ -> },
            onApproveStudent = {},
            onRejectStudent = { _, _ -> },
            onApproveTeacher = { _, _ -> },
            onRejectTeacher = { _, _ -> },
            onResolveReport = {},
            onDismissReport = {},
            onEscalateReport = { _, _ -> },
            onApproveDeletion = {},
            onDenyDeletion = {},
            onDecideEscalation = { _, _, _ -> },
            onAppointCr = { _, _, _, _, _ -> },
            onRevokeRole = { _, _ -> },
        )
    }
}

@Preview(name = "Sub Admin Review - Light", showBackground = true)
@Composable
fun ReviewSubAdminLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        ReviewContent(
            isSubAdmin = true,
            state = ReviewUiState(
                pendingTeachers = listOf(
                    VerificationCandidateItem(
                        profileId = "tp-1",
                        userId = "tu-1",
                        name = "Dr. Mahmudul Hasan",
                        email = "m.hasan@fec.ac.bd",
                        verificationStatus = "PENDING_VERIFICATION",
                        departments = listOf(
                            EntityRef(id = "dept-1", name = "Computer Science & Engineering"),
                        ),
                        registeredAt = "2026-11-29T12:00:00Z",
                    ),
                ),
                activeRoles = listOf(
                    RoleAssignmentItem(
                        id = "role-1",
                        userId = "u-cr-1",
                        name = "Ashiqur Rahman",
                        email = "ashiq.cr@fec.ac.bd",
                        role = UserRoleType.CR,
                        scope = "BATCH",
                        appointmentType = "STANDARD",
                        department = EntityRef("dept-1", "CSE"),
                        session = EntityRef("sess-1", "2022-23"),
                        assignedAt = "2026-11-01T00:00:00Z",
                    ),
                ),
            ),
            onRefresh = {},
            onClearMessage = {},
            onOpenResource = {},
            onClaimReview = {},
            onApproveResource = {},
            onRejectResource = { _, _ -> },
            onApproveStudent = {},
            onRejectStudent = { _, _ -> },
            onApproveTeacher = { _, _ -> },
            onRejectTeacher = { _, _ -> },
            onResolveReport = {},
            onDismissReport = {},
            onEscalateReport = { _, _ -> },
            onApproveDeletion = {},
            onDenyDeletion = {},
            onDecideEscalation = { _, _, _ -> },
            onAppointCr = { _, _, _, _, _ -> },
            onRevokeRole = { _, _ -> },
        )
    }
}

@Preview(name = "Reject Reason Sheet Preview", showBackground = true)
@Composable
fun RejectReasonSheetPreview() {
    NoteKoiTheme(darkTheme = false) {
        RejectReasonBottomSheet(
            title = "Reject Upload",
            targetName = "Algorithms Lecture 03.pdf",
            onConfirm = {},
            onDismiss = {},
        )
    }
}
