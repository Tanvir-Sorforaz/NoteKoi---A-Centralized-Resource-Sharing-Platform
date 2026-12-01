package com.notekoi.feature.review

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.FactCheck
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.notekoi.core.model.AudienceType
import com.notekoi.core.model.CategoryItem
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.PromotionRequestItem
import com.notekoi.core.model.PromotionRequestStatus
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceState
import com.notekoi.core.model.SemesterCourseItem
import com.notekoi.core.model.UploaderType
import com.notekoi.core.network.ModerationQueueItem
import com.notekoi.core.network.ReportItem
import com.notekoi.core.network.SemesterItem
import com.notekoi.core.network.VerificationCandidateItem
import com.notekoi.core.ui.components.NoteKoiEmptyState
import com.notekoi.core.ui.components.NoteKoiErrorState
import com.notekoi.core.ui.components.NoteKoiLoadingState
import com.notekoi.core.ui.components.NoteKoiSelectorField
import com.notekoi.core.ui.components.PaginatedFooter
import com.notekoi.core.ui.components.PickerGroup
import com.notekoi.core.ui.components.PickerOption
import com.notekoi.core.ui.components.ProtectedBadge
import com.notekoi.core.ui.components.ResourceInfoBottomSheet
import com.notekoi.core.ui.components.SearchableSingleSelectSheet
import com.notekoi.core.ui.theme.LocalNoteKoiColors
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme

// =============================================================================
// 1. CR_UPLOAD_QUEUE
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrUploadQueueScreen(
    state: CrGovernanceUiState,
    onSelectFilter: (String) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenResource: (String) -> Unit,
    onClaimReview: (String) -> Unit,
    onApprove: (String) -> Unit,
    onReject: (String, String) -> Unit,
) {
    var detailsTarget by remember { mutableStateOf<ResourceListItem?>(null) }
    var rejectTarget by remember { mutableStateOf<ModerationQueueItem?>(null) }

    detailsTarget?.let { item ->
        ResourceInfoBottomSheet(
            item = item,
            onOpenResource = onOpenResource,
            onDismiss = { detailsTarget = null },
        )
    }

    rejectTarget?.let { item ->
        RejectReasonBottomSheet(
            title = "Reject Upload",
            targetName = item.title,
            minLength = 5,
            onConfirm = { reason ->
                onReject(item.id, reason)
                rejectTarget = null
            },
            onDismiss = { rejectTarget = null },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        GovernanceFilterRow(
            options = listOf("ALL" to "All", "PENDING" to "Pending", "IN_REVIEW" to "In review"),
            selectedKey = state.queueFilter,
            onSelect = onSelectFilter,
        )

        PullToRefreshBox(
            isRefreshing = state.isQueueRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize(),
        ) {
            when {
                state.isQueueLoading -> NoteKoiLoadingState("Loading upload queue...")
                state.queueError != null && state.queueItems.isEmpty() -> NoteKoiErrorState(
                    message = state.queueError,
                    onRetry = onRefresh,
                )
                state.queueItems.isEmpty() -> NoteKoiEmptyState(
                    title = "Upload queue clear",
                    description = "All student uploads matching this filter have been reviewed.",
                    icon = Icons.AutoMirrored.Outlined.FactCheck,
                )
                else -> {
                    LazyColumn(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 32.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(state.queueItems, key = { it.id }) { item ->
                            val fallbackDept = EntityRef(
                                id = state.scope.departmentId ?: "",
                                name = state.scope.departmentName ?: "Department",
                            )
                            val fallbackCollege = state.scope.collegeId?.let {
                                EntityRef(it, state.scope.collegeName ?: "College")
                            }
                            val asResourceItem = item.toResourceListItem(
                                fallbackCollegeId = state.scope.collegeId ?: "",
                                fallbackDepartment = fallbackDept,
                            ).let { res ->
                                if (res.college == null && fallbackCollege != null) res.copy(college = fallbackCollege) else res
                            }

                            val inReview = item.state == ResourceState.IN_REVIEW
                            GovernanceCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        GovernancePillBadge(
                                            text = fileBadgeFor(item.mimeType, item.resourceType),
                                            containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                        )
                                        GovernancePillBadge(
                                            text = if (inReview) "IN REVIEW" else "PENDING",
                                            containerColor = if (inReview) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.tertiaryContainer,
                                            contentColor = if (inReview) MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.onTertiaryContainer,
                                        )
                                        if (item.isProtected) {
                                            ProtectedBadge()
                                        }
                                    }
                                    Text(
                                        text = formatShortDate(item.createdAt),
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }

                                Text(
                                    text = item.title,
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )

                                Text(
                                    text = "${item.course.name} • ${item.category ?: "General"} • ${formatFileSize(item.sizeBytes)}",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.primary,
                                )

                                Text(
                                    text = "Uploaded by ${item.uploader.name}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )

                                // Action Row 1: Preview, Details, Claim (when PENDING)
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    OutlinedButton(
                                        onClick = { onOpenResource(item.id) },
                                        shape = RoundedCornerShape(999.dp),
                                        contentPadding = PaddingValues(horizontal = 10.dp),
                                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Preview", maxLines = 1)
                                    }
                                    OutlinedButton(
                                        onClick = { detailsTarget = asResourceItem },
                                        shape = RoundedCornerShape(999.dp),
                                        contentPadding = PaddingValues(horizontal = 10.dp),
                                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Details", maxLines = 1)
                                    }
                                    if (!inReview) {
                                        OutlinedButton(
                                            onClick = { onClaimReview(item.id) },
                                            shape = RoundedCornerShape(999.dp),
                                            contentPadding = PaddingValues(horizontal = 10.dp),
                                            modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Claim", maxLines = 1)
                                        }
                                    }
                                }

                                // Action Row 2: Reject, Approve
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    OutlinedButton(
                                        onClick = { rejectTarget = item },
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

                        item(key = "queue_footer") {
                            PaginatedFooter(
                                isLoading = state.isQueueLoadingMore,
                                error = state.queuePaginationError,
                                hasMore = state.queueHasMore,
                                onRetry = onLoadMore,
                            )
                            LaunchedEffect(state.queueItems.size, state.queueHasMore) {
                                if (state.queueHasMore && !state.isQueueLoadingMore && state.queuePaginationError == null) {
                                    onLoadMore()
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
// 2. CR_MODERATION_HISTORY
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrModerationHistoryScreen(
    state: CrGovernanceUiState,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenResource: (String) -> Unit,
) {
    PullToRefreshBox(
        isRefreshing = state.isHistoryRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        when {
            state.isHistoryLoading -> NoteKoiLoadingState("Loading moderation history...")
            state.historyError != null && state.historyItems.isEmpty() -> NoteKoiErrorState(
                message = state.historyError,
                onRetry = onRefresh,
            )
            state.historyItems.isEmpty() -> NoteKoiEmptyState(
                title = "No moderation history",
                description = "Completed moderation decisions for your batch will appear here.",
                icon = Icons.Outlined.History,
            )
            else -> {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 32.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(state.historyItems, key = { it.id }) { h ->
                        val isApproved = h.decision == "APPROVED"
                        GovernanceCard(
                            modifier = Modifier
                                .defaultMinSize(minHeight = 48.dp)
                                .clickable { onOpenResource(h.id) },
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                GovernancePillBadge(
                                    text = if (isApproved) "APPROVED" else "REJECTED",
                                    containerColor = if (isApproved) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.errorContainer,
                                    contentColor = if (isApproved) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
                                )
                                Text(
                                    text = formatShortDate(h.decidedAt),
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }

                            Text(
                                text = h.title,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )

                            Text(
                                text = "By ${h.uploader.name} • ${h.course.name}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )

                            if (!h.reason.isNullOrBlank()) {
                                Surface(
                                    color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.5f),
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text(
                                        text = "Reason: ${h.reason}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onErrorContainer,
                                        modifier = Modifier.padding(10.dp),
                                    )
                                }
                            }
                        }
                    }

                    item(key = "history_footer") {
                        PaginatedFooter(
                            isLoading = state.isHistoryLoadingMore,
                            error = state.historyPaginationError,
                            hasMore = state.historyHasMore,
                            onRetry = onLoadMore,
                        )
                        LaunchedEffect(state.historyItems.size, state.historyHasMore) {
                            if (state.historyHasMore && !state.isHistoryLoadingMore && state.historyPaginationError == null) {
                                onLoadMore()
                            }
                        }
                    }
                }
            }
        }
    }
}

// =============================================================================
// 3. CR_BULK_PROMOTE
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrBulkPromoteScreen(
    state: CrGovernanceUiState,
    onSearchChange: (String) -> Unit,
    onToggleSelect: (String) -> Unit,
    onSelectAllLoaded: () -> Unit,
    onClearSelection: () -> Unit,
    onConfirmPromote: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenResource: (String) -> Unit,
) {
    var detailsTarget by remember { mutableStateOf<ResourceListItem?>(null) }
    var showConfirmDialog by remember { mutableStateOf(false) }

    detailsTarget?.let { item ->
        ResourceInfoBottomSheet(
            item = item,
            onOpenResource = onOpenResource,
            onDismiss = { detailsTarget = null },
        )
    }

    if (showConfirmDialog) {
        val count = state.bulkSelectedIds.size
        ConfirmActionDialog(
            title = "Promote $count ${if (count == 1) "note" else "notes"} to Platform?",
            message = "These student-uploaded notes from your batch will become visible across all colleges on NoteKoi Platform.",
            confirmLabel = "Promote to Platform",
            onConfirm = {
                showConfirmDialog = false
                onConfirmPromote()
            },
            onDismiss = { showConfirmDialog = false },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            GovernanceSearchField(
                query = state.bulkSearchQuery,
                onQueryChange = onSearchChange,
                placeholder = "Search approved batch notes...",
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "${state.bulkSelectedIds.size}/50 selected",
                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.primary,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(
                        onClick = onSelectAllLoaded,
                        enabled = state.bulkItems.isNotEmpty(),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    ) {
                        Text("Select all loaded")
                    }
                    if (state.bulkSelectedIds.isNotEmpty()) {
                        TextButton(
                            onClick = onClearSelection,
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        ) {
                            Text("Clear", color = MaterialTheme.colorScheme.error)
                        }
                    }
                }
            }
        }

        PullToRefreshBox(
            isRefreshing = state.isBulkRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.weight(1f),
        ) {
            when {
                state.isBulkLoading -> NoteKoiLoadingState("Loading eligible batch notes...")
                state.bulkError != null && state.bulkItems.isEmpty() -> NoteKoiErrorState(
                    message = state.bulkError,
                    onRetry = onRefresh,
                )
                state.bulkItems.isEmpty() -> NoteKoiEmptyState(
                    title = "No eligible student notes",
                    description = "Only approved, college-scoped student uploads from your own batch can be bulk-promoted.",
                    icon = Icons.Outlined.Upgrade,
                )
                else -> {
                    LazyColumn(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(state.bulkItems, key = { it.id }) { item ->
                            val isSelected = item.id in state.bulkSelectedIds
                            Card(
                                shape = RoundedCornerShape(20.dp),
                                border = BorderStroke(
                                    width = if (isSelected) 2.dp else 1.dp,
                                    color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
                                ),
                                colors = CardDefaults.cardColors(
                                    containerColor = if (isSelected) {
                                        MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.18f)
                                    } else {
                                        com.notekoi.core.ui.theme.noteKoiCardContainerColor()
                                    },
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .defaultMinSize(minHeight = 48.dp)
                                    .clickable { onToggleSelect(item.id) },
                            ) {
                                Row(
                                    modifier = Modifier.padding(14.dp),
                                    verticalAlignment = Alignment.Top,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    Checkbox(
                                        checked = isSelected,
                                        onCheckedChange = { onToggleSelect(item.id) },
                                        modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                                    )
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            GovernancePillBadge(
                                                text = fileBadgeFor(item.mimeType, item.resourceType),
                                                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                                contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                            )
                                            Text(
                                                text = item.course.name,
                                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                                color = MaterialTheme.colorScheme.primary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                        Text(
                                            text = item.title,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = "By ${item.uploader.name} • ${formatFileSize(item.sizeBytes)}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            if (item.isProtected) {
                                                ProtectedBadge()
                                            }
                                            OutlinedButton(
                                                onClick = { detailsTarget = item },
                                                shape = RoundedCornerShape(999.dp),
                                                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                            ) {
                                                Text("Details")
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        item(key = "bulk_footer") {
                            PaginatedFooter(
                                isLoading = state.isBulkLoadingMore,
                                error = state.bulkPaginationError,
                                hasMore = state.bulkHasMore,
                                onRetry = onLoadMore,
                            )
                            LaunchedEffect(state.bulkItems.size, state.bulkHasMore) {
                                if (state.bulkHasMore && !state.isBulkLoadingMore && state.bulkPaginationError == null) {
                                    onLoadMore()
                                }
                            }
                        }
                    }
                }
            }
        }

        // Sticky bottom CTA bar
        Surface(
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 2.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                Box(modifier = Modifier.padding(16.dp)) {
                    val selectedCount = state.bulkSelectedIds.size
                    Button(
                        onClick = { showConfirmDialog = true },
                        enabled = selectedCount > 0 && !state.isBulkPromoting,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 52.dp),
                    ) {
                        if (state.isBulkPromoting) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary,
                            )
                            Spacer(Modifier.width(8.dp))
                        }
                        Text(
                            text = if (selectedCount == 0) {
                                "Select notes to promote"
                            } else {
                                "Promote $selectedCount ${if (selectedCount == 1) "note" else "notes"} to Platform"
                            },
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                        )
                    }
                }
            }
        }
    }
}

// =============================================================================
// 4. CR_STUDENT_VERIFICATION
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrStudentVerificationScreen(
    state: CrGovernanceUiState,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onApprove: (String) -> Unit,
    onReject: (String, String) -> Unit,
) {
    var rejectTarget by remember { mutableStateOf<VerificationCandidateItem?>(null) }

    rejectTarget?.let { student ->
        RejectReasonBottomSheet(
            title = "Reject Student",
            targetName = student.name,
            minLength = 5,
            onConfirm = { reason ->
                onReject(student.profileId, reason)
                rejectTarget = null
            },
            onDismiss = { rejectTarget = null },
        )
    }

    PullToRefreshBox(
        isRefreshing = state.isPendingStudentsRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        when {
            state.isPendingStudentsLoading -> NoteKoiLoadingState("Loading pending students...")
            state.pendingStudentsError != null && state.pendingStudents.isEmpty() -> NoteKoiErrorState(
                message = state.pendingStudentsError,
                onRetry = onRefresh,
            )
            state.pendingStudents.isEmpty() -> NoteKoiEmptyState(
                title = "No pending registrations",
                description = "All student registrations for your batch have been verified.",
                icon = Icons.Outlined.HowToReg,
            )
            else -> {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 32.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(state.pendingStudents, key = { it.profileId }) { student ->
                        GovernanceCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = student.name,
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = formatShortDate(student.registeredAt),
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                GovernancePillBadge(
                                    text = "Reg: ${student.regNo ?: "—"}",
                                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                )
                                Text(
                                    text = student.email,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }

                            val deptSess = listOfNotNull(student.department?.name, student.session?.name)
                                .joinToString(" · ")
                            if (deptSess.isNotBlank()) {
                                Text(
                                    text = deptSess,
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                OutlinedButton(
                                    onClick = { rejectTarget = student },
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

                    item(key = "students_verify_footer") {
                        PaginatedFooter(
                            isLoading = state.isPendingStudentsLoadingMore,
                            hasMore = state.pendingStudentsHasMore,
                            onRetry = onLoadMore,
                        )
                    }
                }
            }
        }
    }
}

// =============================================================================
// 5. CR_BATCH_DIRECTORY
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrBatchDirectoryScreen(
    state: CrGovernanceUiState,
    onSearchChange: (String) -> Unit,
    onRefresh: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GovernanceSearchField(
                query = state.batchSearchQuery,
                onQueryChange = onSearchChange,
                placeholder = "Search students or RegNo...",
                modifier = Modifier.weight(1f),
            )
            GovernancePillBadge(
                text = "${state.batchTotal} total",
                containerColor = MaterialTheme.colorScheme.primaryContainer,
                contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
            )
        }

        PullToRefreshBox(
            isRefreshing = state.isBatchRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize(),
        ) {
            when {
                state.isBatchLoading -> NoteKoiLoadingState("Loading batch directory...")
                state.batchError != null && state.batchStudents.isEmpty() -> NoteKoiErrorState(
                    message = state.batchError,
                    onRetry = onRefresh,
                )
                state.batchStudents.isEmpty() -> NoteKoiEmptyState(
                    title = "No students matched",
                    description = "Try clearing your search to see all verified students in your batch.",
                    icon = Icons.Outlined.Groups,
                )
                else -> {
                    LazyColumn(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 32.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(state.batchStudents, key = { it.profileId }) { student ->
                            GovernanceCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Text(
                                            text = student.name,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        )
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            GovernancePillBadge(
                                                text = "Reg ${student.regNo ?: "—"}",
                                                containerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
                                                contentColor = MaterialTheme.colorScheme.onSurface,
                                            )
                                            if (student.role != "STUDENT") {
                                                GovernancePillBadge(
                                                    text = student.role.replace("_", "-"),
                                                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                                )
                                            }
                                        }
                                    }
                                    GovernancePillBadge(
                                        text = "Verified",
                                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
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
// 6. CR_BATCH_REPORTS
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrBatchReportsScreen(
    state: CrGovernanceUiState,
    onSelectStatus: (String) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenResource: (String) -> Unit,
    onResolve: (String) -> Unit,
    onDismissReport: (String) -> Unit,
    onEscalate: (String, String) -> Unit,
) {
    var escalateTarget by remember { mutableStateOf<ReportItem?>(null) }

    escalateTarget?.let { rep ->
        EscalateReasonBottomSheet(
            minLength = 10,
            onConfirm = { reason ->
                onEscalate(rep.id, reason)
                escalateTarget = null
            },
            onDismiss = { escalateTarget = null },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        GovernanceFilterRow(
            options = listOf("PENDING" to "Pending", "RESOLVED" to "Resolved", "DISMISSED" to "Dismissed"),
            selectedKey = state.reportStatusFilter,
            onSelect = onSelectStatus,
        )

        PullToRefreshBox(
            isRefreshing = state.isReportsRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize(),
        ) {
            when {
                state.isReportsLoading -> NoteKoiLoadingState("Loading batch reports...")
                state.reportsError != null && state.reports.isEmpty() -> NoteKoiErrorState(
                    message = state.reportsError,
                    onRetry = onRefresh,
                )
                state.reports.isEmpty() -> NoteKoiEmptyState(
                    title = "No ${state.reportStatusFilter.lowercase()} reports",
                    description = "Batch reports matching this status will appear here.",
                    icon = Icons.Outlined.Flag,
                )
                else -> {
                    LazyColumn(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 32.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(state.reports, key = { it.id }) { rep ->
                            GovernanceCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    GovernancePillBadge(
                                        text = rep.resource?.course?.name ?: "COURSE",
                                        containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                    )
                                    Text(
                                        text = formatShortDate(rep.createdAt),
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

                                if (rep.status == "PENDING") {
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
                                            onClick = { onDismissReport(rep.id) },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Dismiss")
                                        }
                                        OutlinedButton(
                                            onClick = { escalateTarget = rep },
                                            shape = RoundedCornerShape(999.dp),
                                            colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.tertiary),
                                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.tertiary),
                                            modifier = Modifier.weight(1.4f).defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Escalate to Sub Admin", maxLines = 1)
                                        }
                                    }
                                } else {
                                    OutlinedButton(
                                        onClick = { onOpenResource(rep.resourceId) },
                                        shape = RoundedCornerShape(999.dp),
                                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Open Resource")
                                    }
                                }
                            }
                        }

                        item(key = "reports_footer") {
                            PaginatedFooter(
                                isLoading = state.isReportsLoadingMore,
                                error = state.reportsPaginationError,
                                hasMore = state.reportsHasMore,
                                onRetry = onLoadMore,
                            )
                            LaunchedEffect(state.reports.size, state.reportsHasMore) {
                                if (state.reportsHasMore && !state.isReportsLoadingMore && state.reportsPaginationError == null) {
                                    onLoadMore()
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
// 7. CR_COURSE_CATEGORIES
// =============================================================================
@Composable
fun CrCourseCategoriesScreen(
    state: CrGovernanceUiState,
    onSelectSemester: (SemesterItem) -> Unit,
    onSelectCourse: (SemesterCourseItem) -> Unit,
    onCreateCategory: (String) -> Unit,
    onRenameCategory: (String, String) -> Unit,
    onDeleteCategory: (String) -> Unit,
    onRetry: () -> Unit,
) {
    var showSemesterSheet by remember { mutableStateOf(false) }
    var showCourseSheet by remember { mutableStateOf(false) }
    var showAddDialog by remember { mutableStateOf(false) }
    var renameTarget by remember { mutableStateOf<CategoryItem?>(null) }
    var deleteTarget by remember { mutableStateOf<CategoryItem?>(null) }

    if (showSemesterSheet) {
        SearchableSingleSelectSheet(
            title = "Select Semester",
            groups = listOf(
                PickerGroup(
                    title = "Semesters 1–8",
                    items = state.semesters.map {
                        PickerOption(id = it.id, title = it.name, badge = "Sem ${it.number}")
                    },
                ),
            ),
            selectedId = state.selectedSemester?.id,
            onSelect = { opt ->
                state.semesters.firstOrNull { it.id == opt.id }?.let(onSelectSemester)
            },
            onDismiss = { showSemesterSheet = false },
        )
    }

    if (showCourseSheet) {
        SearchableSingleSelectSheet(
            title = "Catalog Courses",
            groups = listOf(
                PickerGroup(
                    title = state.scope.departmentName ?: "Department Courses",
                    items = state.catalogCourses.map { c ->
                        PickerOption(
                            id = c.id,
                            title = c.displayName(),
                            subtitle = c.teacherNames.takeIf { it.isNotEmpty() }?.joinToString(", "),
                            badge = "${c.fileCount} files",
                        )
                    },
                ),
            ),
            selectedId = state.selectedCourse?.id,
            onSelect = { opt ->
                state.catalogCourses.firstOrNull { it.id == opt.id }?.let(onSelectCourse)
            },
            onDismiss = { showCourseSheet = false },
        )
    }

    if (showAddDialog) {
        CategoryNameDialog(
            title = "Add Course Category",
            initialValue = "",
            confirmLabel = "Add category",
            onConfirm = { name ->
                onCreateCategory(name)
                showAddDialog = false
            },
            onDismiss = { showAddDialog = false },
        )
    }

    renameTarget?.let { cat ->
        val catId = cat.id
        if (catId != null) {
            CategoryNameDialog(
                title = "Rename Category",
                initialValue = cat.name,
                confirmLabel = "Save",
                onConfirm = { newName ->
                    onRenameCategory(catId, newName)
                    renameTarget = null
                },
                onDismiss = { renameTarget = null },
            )
        }
    }

    deleteTarget?.let { cat ->
        val catId = cat.id
        if (catId != null) {
            ConfirmActionDialog(
                title = "Delete \"${cat.name}\"?",
                message = "Only empty categories can be deleted. If files exist in this category, remove or move them first.",
                confirmLabel = "Delete",
                isDestructive = true,
                onConfirm = {
                    onDeleteCategory(catId)
                    deleteTarget = null
                },
                onDismiss = { deleteTarget = null },
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        NoteKoiSelectorField(
            label = "Semester (1–8)",
            selectedTitle = state.selectedSemester?.name,
            placeholder = if (state.isSemestersLoading) "Loading semesters..." else "Select semester",
            onClick = { showSemesterSheet = true },
            enabled = state.semesters.isNotEmpty(),
        )

        NoteKoiSelectorField(
            label = "Catalog Course (${state.scope.departmentName ?: "Department"})",
            selectedTitle = state.selectedCourse?.displayName(),
            placeholder = when {
                state.isCatalogLoading -> "Loading courses..."
                state.catalogCourses.isEmpty() -> "No courses in selected semester"
                else -> "Select course"
            },
            onClick = { showCourseSheet = true },
            enabled = state.catalogCourses.isNotEmpty(),
        )

        if (state.catalogError != null) {
            NoteKoiErrorState(message = state.catalogError, onRetry = onRetry)
            return@Column
        }

        val selectedCourse = state.selectedCourse
        if (state.isSemestersLoading || state.isCatalogLoading) {
            NoteKoiLoadingState("Loading course catalog...")
        } else if (selectedCourse == null) {
            NoteKoiEmptyState(
                title = "Select a course",
                description = "Pick a semester and course above to manage college-scoped categories.",
                icon = Icons.Outlined.Category,
            )
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Categories (${selectedCourse.categories.size + 1})",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                )
                Button(
                    onClick = { showAddDialog = true },
                    enabled = !state.isCategoryMutating,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Add category")
                }
            }

            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 32.dp),
                modifier = Modifier.fillMaxSize(),
            ) {
                // Locked system category row
                item(key = "system_sirs_slides") {
                    GovernanceCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Lock,
                                contentDescription = "System locked",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Sir's slides",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                )
                                Text(
                                    text = "Built-in category for Teacher lectures",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            GovernancePillBadge(
                                text = "System",
                                containerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
                                contentColor = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }

                items(selectedCourse.categories, key = { it.id ?: it.name }) { cat ->
                    GovernanceCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = cat.name,
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                )
                                Text(
                                    text = "${cat.fileCount} ${if (cat.fileCount == 1) "file" else "files"}",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (cat.id != null) {
                                IconButton(
                                    onClick = { renameTarget = cat },
                                    enabled = !state.isCategoryMutating,
                                    modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                                ) {
                                    Icon(Icons.Outlined.Edit, contentDescription = "Rename ${cat.name}")
                                }
                                IconButton(
                                    onClick = { deleteTarget = cat },
                                    enabled = !state.isCategoryMutating,
                                    modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                                ) {
                                    Icon(
                                        Icons.Outlined.DeleteOutline,
                                        contentDescription = "Delete ${cat.name}",
                                        tint = MaterialTheme.colorScheme.error,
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

@Composable
private fun CategoryNameDialog(
    title: String,
    initialValue: String,
    confirmLabel: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var value by remember(initialValue) { mutableStateOf(initialValue) }
    val valid = value.trim().length >= 2 && !value.trim().equals("sir's slides", ignoreCase = true)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)) },
        text = {
            OutlinedTextField(
                value = value,
                onValueChange = { value = it },
                label = { Text("Category name") },
                placeholder = { Text("e.g. Midterm Notes") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
                supportingText = {
                    if (value.trim().equals("sir's slides", ignoreCase = true)) {
                        Text("\"Sir's slides\" is reserved", color = MaterialTheme.colorScheme.error)
                    } else {
                        Text("Minimum 2 characters")
                    }
                },
            )
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(value.trim()) },
                enabled = valid,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Text(confirmLabel)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Text("Cancel")
            }
        },
    )
}

// =============================================================================
// 8. CR_PROMOTION_REQUESTS
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrPromotionRequestsScreen(
    state: CrGovernanceUiState,
    onSelectStatus: (String?) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenResource: (String) -> Unit,
) {
    val selectedKey = state.promoStatusFilter ?: "ALL"

    Column(modifier = Modifier.fillMaxSize()) {
        GovernanceFilterRow(
            options = listOf(
                "ALL" to "All",
                "PENDING" to "Pending",
                "APPROVED" to "Approved",
                "DISMISSED" to "Dismissed",
            ),
            selectedKey = selectedKey,
            onSelect = { key -> onSelectStatus(if (key == "ALL") null else key) },
        )

        PullToRefreshBox(
            isRefreshing = state.isPromoRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier.fillMaxSize(),
        ) {
            when {
                state.isPromoLoading -> NoteKoiLoadingState("Loading promotion requests...")
                state.promoError != null && state.promoRequests.isEmpty() -> NoteKoiErrorState(
                    message = state.promoError,
                    onRetry = onRefresh,
                )
                state.promoRequests.isEmpty() -> NoteKoiEmptyState(
                    title = "No outgoing promotion requests",
                    description = "Open any Teacher lecture shared with your batch in Library and tap \"Request Platform Sharing\" to ask the Teacher to publish it cross-college.",
                    icon = Icons.Outlined.Campaign,
                )
                else -> {
                    LazyColumn(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 32.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(state.promoRequests, key = { it.id }) { req ->
                            PromotionRequestCard(
                                item = req,
                                onClick = { onOpenResource(req.resourceId) },
                            )
                        }

                        item(key = "promo_footer") {
                            PaginatedFooter(
                                isLoading = state.isPromoLoadingMore,
                                error = state.promoPaginationError,
                                hasMore = state.promoHasMore,
                                onRetry = onLoadMore,
                            )
                            LaunchedEffect(state.promoRequests.size, state.promoHasMore) {
                                if (state.promoHasMore && !state.isPromoLoadingMore && state.promoPaginationError == null) {
                                    onLoadMore()
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PromotionRequestCard(
    item: PromotionRequestItem,
    onClick: () -> Unit,
) {
    val extendedColors = LocalNoteKoiColors.current
    val (statusContainer, statusContent) = when (item.status) {
        PromotionRequestStatus.PENDING -> extendedColors.warningContainer to extendedColors.onWarningContainer
        PromotionRequestStatus.APPROVED -> MaterialTheme.colorScheme.primaryContainer to MaterialTheme.colorScheme.onPrimaryContainer
        PromotionRequestStatus.DISMISSED -> MaterialTheme.colorScheme.errorContainer to MaterialTheme.colorScheme.onErrorContainer
    }

    GovernanceCard(
        modifier = Modifier
            .defaultMinSize(minHeight = 48.dp)
            .clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GovernancePillBadge(
                text = item.status.name,
                containerColor = statusContainer,
                contentColor = statusContent,
            )
            Text(
                text = formatShortDate(item.createdAt),
                style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        Text(
            text = item.resource?.title ?: "Lecture #${item.resourceId.take(8)}",
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )

        val courseLine = item.resource?.course?.name?.let { "$it • " } ?: ""
        Text(
            text = "${courseLine}Teacher: ${item.teacher?.name ?: "Instructor"}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        if (!item.note.isNullOrBlank()) {
            Surface(
                color = MaterialTheme.colorScheme.surfaceContainer,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "Your note: \"${item.note}\"",
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(10.dp),
                )
            }
        }

        if (item.status == PromotionRequestStatus.DISMISSED && !item.decisionReason.isNullOrBlank()) {
            Surface(
                color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.6f),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "Teacher decision: ${item.decisionReason}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onErrorContainer,
                    modifier = Modifier.padding(10.dp),
                )
            }
        }
    }
}

// =============================================================================
// PREVIEWS (Phase 5 Stress-Test Previews)
// =============================================================================
private fun previewBulkResource(
    id: String,
    title: String,
    course: String,
    uploader: String,
    isProtected: Boolean = false,
): ResourceListItem = ResourceListItem(
    id = id,
    title = title,
    resourceType = "NOTES",
    audience = AudienceType.COLLEGE,
    isProtected = isProtected,
    state = ResourceState.APPROVED,
    uploaderType = UploaderType.STUDENT,
    collegeId = "col-1",
    sessionId = "sess-1",
    createdAt = "2026-11-30T09:00:00Z",
    updatedAt = "2026-11-30T09:00:00Z",
    uploader = EntityRef("u-$id", uploader),
    college = EntityRef("col-1", "Rajshahi College"),
    department = EntityRef("dept-1", "CSE"),
    course = EntityRef("c-$id", course),
    session = EntityRef("sess-1", "2023-24"),
    versionNo = 1,
    mimeType = "application/pdf",
    sizeBytes = 3_240_000L,
)

@Preview(
    name = "CR Bulk Promote - Warm Paper (Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun CrBulkPromoteLightPreview() {
    val items = listOf(
        previewBulkResource("r1", "Data Structures & Algorithms Complete Handnotes", "CSE-2101", "Tanvir Ahmed", isProtected = true),
        previewBulkResource("r2", "Operating Systems Process Scheduling Summary", "CSE-3103", "Nadia Karim"),
        previewBulkResource("r3", "Computer Networks TCP/IP Lab Report & Notes", "CSE-3201", "Farhan Sadik"),
        previewBulkResource("r4", "Database Normalization Cheat Sheet", "CSE-2205", "Sumaiya Rahman"),
    )
    NoteKoiTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            CrBulkPromoteScreen(
                state = CrGovernanceUiState(
                    scope = CrScopeInfo("col-1", "Rajshahi College", "dept-1", "CSE", "sess-1", "2023-24"),
                    bulkItems = items,
                    bulkSelectedIds = setOf("r1", "r2", "r3"),
                ),
                onSearchChange = {},
                onToggleSelect = {},
                onSelectAllLoaded = {},
                onClearSelection = {},
                onConfirmPromote = {},
                onRefresh = {},
                onLoadMore = {},
                onOpenResource = {},
            )
        }
    }
}

@Preview(
    name = "CR Promotion Requests - Warm Paper (Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun CrPromotionRequestsLightPreview() {
    val baseResource = previewBulkResource("r10", "Compiler Design LL(1) Parsing Slides", "CSE-4101", "Prof. Mahbubur Rahman")
        .copy(uploaderType = UploaderType.TEACHER, audience = AudienceType.PERMITTED)
    val requests = listOf(
        PromotionRequestItem(
            id = "pr-1",
            resourceId = "r10",
            requestedById = "cr-1",
            teacherId = "t-1",
            sessionId = "sess-1",
            note = "Very helpful diagram walkthrough—other colleges asked for access.",
            status = PromotionRequestStatus.PENDING,
            createdAt = "2026-11-30T10:00:00Z",
            updatedAt = "2026-11-30T10:00:00Z",
            resource = baseResource,
            teacher = EntityRef("t-1", "Prof. Mahbubur Rahman"),
            session = EntityRef("sess-1", "2023-24"),
        ),
        PromotionRequestItem(
            id = "pr-2",
            resourceId = "r11",
            requestedById = "cr-1",
            teacherId = "t-2",
            sessionId = "sess-1",
            note = "Clean midterm review slide deck.",
            status = PromotionRequestStatus.APPROVED,
            createdAt = "2026-11-28T10:00:00Z",
            updatedAt = "2026-11-29T10:00:00Z",
            resource = baseResource.copy(id = "r11", title = "Discrete Math Graph Theory Lecture 04"),
            teacher = EntityRef("t-2", "Dr. Nusrat Jahan"),
            session = EntityRef("sess-1", "2023-24"),
        ),
        PromotionRequestItem(
            id = "pr-3",
            resourceId = "r12",
            requestedById = "cr-1",
            teacherId = "t-3",
            sessionId = "sess-1",
            note = "Please share with all colleges.",
            status = PromotionRequestStatus.DISMISSED,
            decisionReason = "Contains draft exam solutions reserved for our current batch only.",
            createdAt = "2026-11-25T10:00:00Z",
            updatedAt = "2026-11-26T10:00:00Z",
            resource = baseResource.copy(id = "r12", title = "Machine Learning Assignment 2 Solution Set"),
            teacher = EntityRef("t-3", "Dr. Kamrul Hasan"),
            session = EntityRef("sess-1", "2023-24"),
        ),
    )
    NoteKoiTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.background) {
            CrPromotionRequestsScreen(
                state = CrGovernanceUiState(
                    promoRequests = requests,
                ),
                onSelectStatus = {},
                onRefresh = {},
                onLoadMore = {},
                onOpenResource = {},
            )
        }
    }
}
