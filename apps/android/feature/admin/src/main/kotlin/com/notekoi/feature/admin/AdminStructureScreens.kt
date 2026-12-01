package com.notekoi.feature.admin

import android.content.res.Configuration
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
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
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.SemesterCourseItem
import com.notekoi.core.network.CollegeAdminItem
import com.notekoi.core.network.CollegeDepartmentLink
import com.notekoi.core.network.CourseAdminItem
import com.notekoi.core.network.DepartmentAdminItem
import com.notekoi.core.network.SemesterItem
import com.notekoi.core.network.SessionAdminItem
import com.notekoi.core.ui.components.NoteKoiEmptyState
import com.notekoi.core.ui.components.NoteKoiErrorState
import com.notekoi.core.ui.components.NoteKoiLoadingState
import com.notekoi.core.ui.components.NoteKoiSelectorField
import com.notekoi.core.ui.components.PaginatedFooter
import com.notekoi.core.ui.components.PickerGroup
import com.notekoi.core.ui.components.PickerOption
import com.notekoi.core.ui.components.SearchableSingleSelectSheet
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme

// =============================================================================
// 1. ADMIN_HEALTH — System Health & Platform Overview
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminHealthScreen(
    state: AdminStructureUiState,
    onRefresh: () -> Unit,
    onNavigate: (AdminDestination) -> Unit,
) {
    if (state.isHealthLoading) {
        NoteKoiLoadingState("Checking platform health...")
        return
    }

    PullToRefreshBox(
        isRefreshing = state.isHealthRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 88.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.fillMaxSize(),
        ) {
            item(key = "health_status_card") {
                Card(
                    shape = RoundedCornerShape(20.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    colors = CardDefaults.cardColors(
                        containerColor = if (state.isHealthOk) {
                            MaterialTheme.colorScheme.primaryContainer
                        } else {
                            MaterialTheme.colorScheme.errorContainer
                        },
                    ),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    val containerContent = if (state.isHealthOk) {
                        MaterialTheme.colorScheme.onPrimaryContainer
                    } else {
                        MaterialTheme.colorScheme.onErrorContainer
                    }

                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(
                                    imageVector = if (state.isHealthOk) Icons.Outlined.CheckCircle else Icons.Outlined.Warning,
                                    contentDescription = null,
                                    tint = containerContent,
                                )
                                Column {
                                    Text(
                                        text = if (state.isHealthOk) "System Healthy" else "System Degraded",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        color = containerContent,
                                    )
                                    Text(
                                        text = "GET /health · Uptime ${formatUptime(state.uptimeSeconds)}",
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = containerContent.copy(alpha = 0.85f),
                                    )
                                }
                            }

                            OutlinedButton(
                                onClick = onRefresh,
                                enabled = !state.isHealthRefreshing,
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                            ) {
                                Icon(Icons.Outlined.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Refresh")
                            }
                        }

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Surface(
                                color = MaterialTheme.colorScheme.surface.copy(alpha = 0.6f),
                                shape = RoundedCornerShape(10.dp),
                            ) {
                                Text(
                                    text = "Database: ${state.databaseStatus.uppercase()}",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                )
                            }
                            Surface(
                                color = MaterialTheme.colorScheme.surface.copy(alpha = 0.6f),
                                shape = RoundedCornerShape(10.dp),
                            ) {
                                Text(
                                    text = "Redis: ${state.redisStatus.uppercase()}",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                )
                            }
                        }

                        state.healthError?.let { err ->
                            Text(
                                text = err,
                                style = MaterialTheme.typography.bodyMedium,
                                color = containerContent,
                            )
                        }
                    }
                }
            }

            item(key = "summary_header") {
                Text(
                    text = "Platform Overview",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                )
            }

            item(key = "summary_row_1") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    AdminSummaryJumpCard(
                        title = "Colleges",
                        count = state.summaryCollegesCount,
                        icon = Icons.Outlined.AccountBalance,
                        onClick = { onNavigate(AdminDestination.ADMIN_COLLEGES) },
                        modifier = Modifier.weight(1f),
                    )
                    AdminSummaryJumpCard(
                        title = "Departments",
                        count = state.summaryDepartmentsCount,
                        icon = Icons.Outlined.Apartment,
                        onClick = { onNavigate(AdminDestination.ADMIN_DEPARTMENTS) },
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            item(key = "summary_row_2") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    AdminSummaryJumpCard(
                        title = "Sessions",
                        count = state.summarySessionsCount,
                        icon = Icons.Outlined.DateRange,
                        onClick = { onNavigate(AdminDestination.ADMIN_SESSIONS) },
                        modifier = Modifier.weight(1f),
                    )
                    AdminSummaryJumpCard(
                        title = "Audit Logs",
                        count = state.summaryAuditLogsCount,
                        icon = Icons.AutoMirrored.Outlined.ReceiptLong,
                        onClick = { onNavigate(AdminDestination.ADMIN_AUDIT_LOGS) },
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            item(key = "quick_actions_header") {
                Text(
                    text = "Quick Management Jumps",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                )
            }

            item(key = "quick_jumps") {
                AdminCard {
                    QuickJumpRow(
                        label = "Global Catalog (Semester × Dept)",
                        icon = Icons.Outlined.Public,
                        onClick = { onNavigate(AdminDestination.ADMIN_CATALOG) },
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    QuickJumpRow(
                        label = "Sub Admin Appointments",
                        icon = Icons.Outlined.SupervisorAccount,
                        onClick = { onNavigate(AdminDestination.ADMIN_SUBADMINS) },
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    QuickJumpRow(
                        label = "Audited Resource Overrides",
                        icon = Icons.Outlined.Tune,
                        onClick = { onNavigate(AdminDestination.ADMIN_OVERRIDES) },
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    QuickJumpRow(
                        label = "Courses & Semesters 1–8",
                        icon = Icons.AutoMirrored.Outlined.MenuBook,
                        onClick = { onNavigate(AdminDestination.ADMIN_COURSES) },
                    )
                }
            }
        }
    }
}

@Composable
private fun AdminSummaryJumpCard(
    title: String,
    count: Int,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AdminCard(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
            )
            Text(
                text = count.toString(),
                style = NoteKoiMonoStyle.copy(fontSize = 20.sp, fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
            )
        }
        Text(
            text = title,
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
        )
        OutlinedButton(
            onClick = onClick,
            shape = RoundedCornerShape(999.dp),
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp),
        ) {
            Text("Manage")
        }
    }
}

@Composable
private fun QuickJumpRow(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
) {
    TextButton(
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.weight(1f),
            ) {
                Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text(
                    text = label,
                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
            Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// =============================================================================
// 2. ADMIN_COLLEGES — Colleges + Department Adoption
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminCollegesScreen(
    state: AdminStructureUiState,
    onSearchChange: (String) -> Unit,
    onSelectStatus: (String) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onCreateCollege: (String, () -> Unit) -> Unit,
    onUpdateCollege: (String, String, Boolean, () -> Unit) -> Unit,
    onDeleteCollege: (String) -> Unit,
    onOpenDepartments: (CollegeAdminItem) -> Unit,
    onDismissDepartments: () -> Unit,
    onAdoptDepartment: (String, String) -> Unit,
    onRemoveCollegeDepartment: (String, String) -> Unit,
) {
    var showCreateSheet by remember { mutableStateOf(false) }
    var editTarget by remember { mutableStateOf<CollegeAdminItem?>(null) }
    var deleteTarget by remember { mutableStateOf<CollegeAdminItem?>(null) }

    if (showCreateSheet) {
        CollegeFormSheet(
            initialCollege = null,
            isMutating = state.isMutating,
            onSave = { name, _ ->
                onCreateCollege(name) { showCreateSheet = false }
            },
            onDismiss = { showCreateSheet = false },
        )
    }

    editTarget?.let { target ->
        CollegeFormSheet(
            initialCollege = target,
            isMutating = state.isMutating,
            onSave = { name, isActive ->
                onUpdateCollege(target.id, name, isActive) { editTarget = null }
            },
            onDismiss = { editTarget = null },
        )
    }

    deleteTarget?.let { target ->
        AdminConfirmDeleteDialog(
            title = "Deactivate College?",
            message = "Deactivating \"${target.name}\" keeps existing profiles and resources intact while blocking new registrations.",
            confirmLabel = "Deactivate",
            onConfirm = {
                onDeleteCollege(target.id)
                deleteTarget = null
            },
            onDismiss = { deleteTarget = null },
        )
    }

    state.collegeDeptSheet.college?.let { college ->
        ManageCollegeDepartmentsSheet(
            college = college,
            state = state.collegeDeptSheet,
            onAdoptDepartment = { deptId -> onAdoptDepartment(college.id, deptId) },
            onRemoveDepartment = { deptId -> onRemoveCollegeDepartment(college.id, deptId) },
            onDismiss = onDismissDepartments,
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            AdminSearchField(
                query = state.collegeSearch,
                onQueryChange = onSearchChange,
                placeholder = "Search colleges by name...",
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("active" to "Active", "all" to "All").forEach { (key, label) ->
                        FilterChip(
                            selected = state.collegeStatusFilter == key,
                            onClick = { onSelectStatus(key) },
                            label = { Text(label) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
                Button(
                    onClick = { showCreateSheet = true },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Add College")
                }
            }
        }

        when {
            state.isCollegesLoading -> NoteKoiLoadingState("Loading colleges...")
            state.collegesError != null -> NoteKoiErrorState(state.collegesError, onRetry = onRefresh)
            else -> {
                PullToRefreshBox(
                    isRefreshing = state.isCollegesRefreshing,
                    onRefresh = onRefresh,
                    modifier = Modifier.fillMaxSize(),
                ) {
                    if (state.visibleColleges.isEmpty()) {
                        NoteKoiEmptyState(
                            title = "No colleges found",
                            description = "Add a college or adjust your search and status filter.",
                            icon = Icons.Outlined.AccountBalance,
                        )
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 88.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(state.visibleColleges, key = { it.id }) { college ->
                                AdminCard {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = college.name,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            modifier = Modifier.weight(1f).padding(end = 8.dp),
                                        )
                                        AdminPillBadge(
                                            text = if (college.isActive) "Active" else "Inactive",
                                            containerColor = if (college.isActive) {
                                                MaterialTheme.colorScheme.primaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.errorContainer
                                            },
                                            contentColor = if (college.isActive) {
                                                MaterialTheme.colorScheme.onPrimaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.onErrorContainer
                                            },
                                        )
                                    }

                                    Text(
                                        text = "${college.departmentCount} adopted depts · ${college.studentCount} students",
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { onOpenDepartments(college) },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(1.2f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Departments")
                                        }
                                        OutlinedButton(
                                            onClick = { editTarget = college },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(0.8f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Edit")
                                        }
                                        if (college.isActive) {
                                            TextButton(
                                                onClick = { deleteTarget = college },
                                                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                            ) {
                                                Text("Delete", color = MaterialTheme.colorScheme.error)
                                            }
                                        }
                                    }
                                }
                            }

                            item(key = "colleges_footer") {
                                PaginatedFooter(
                                    isLoading = state.isCollegesLoadingMore,
                                    hasMore = state.collegesHasMore,
                                    onRetry = onLoadMore,
                                    endOfListText = "End of colleges (${state.allColleges.size})",
                                )
                                LaunchedEffect(state.visibleColleges.size, state.collegesHasMore) {
                                    if (state.collegesHasMore && !state.isCollegesLoadingMore) {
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
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CollegeFormSheet(
    initialCollege: CollegeAdminItem?,
    isMutating: Boolean,
    onSave: (String, Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    var name by remember(initialCollege?.id) { mutableStateOf(initialCollege?.name.orEmpty()) }
    var isActive by remember(initialCollege?.id) { mutableStateOf(initialCollege?.isActive ?: true) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text(
                text = if (initialCollege == null) "Add College" else "Edit College",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("College name") },
                placeholder = { Text("e.g. Dhaka Engineering College") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
            if (initialCollege != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Active for registration & uploads",
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Switch(checked = isActive, onCheckedChange = { isActive = it })
                }
            }
            Button(
                onClick = { onSave(name, isActive) },
                enabled = !isMutating && name.trim().length >= 2,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp),
            ) {
                Text(if (isMutating) "Saving..." else "Save College")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ManageCollegeDepartmentsSheet(
    college: CollegeAdminItem,
    state: ManageCollegeDepartmentsState,
    onAdoptDepartment: (String) -> Unit,
    onRemoveDepartment: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var showAdoptPicker by remember { mutableStateOf(false) }

    if (showAdoptPicker) {
        val options = state.availableDepartments.map { dept ->
            PickerOption(
                id = dept.id,
                title = dept.name,
                subtitle = "${dept.sessionCount} sessions · ${dept.courseCount} courses",
            )
        }
        SearchableSingleSelectSheet(
            title = "Adopt Department",
            groups = listOf(PickerGroup("Available Global Departments", options)),
            selectedId = null,
            onSelect = { opt -> onAdoptDepartment(opt.id) },
            onDismiss = { showAdoptPicker = false },
            totalCount = options.size,
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
        modifier = Modifier.fillMaxHeight(0.88f),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = college.name,
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = "${state.adoptedDepartments.size} adopted departments · ${state.studentCount} students · ${state.teacherCount} teachers",
                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Close, contentDescription = "Close")
                }
            }

            Button(
                onClick = { showAdoptPicker = true },
                enabled = !state.isLoading && !state.isMutating && state.availableDepartments.isNotEmpty(),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp),
            ) {
                Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    text = if (state.availableDepartments.isEmpty()) "All active departments adopted" else "+ Adopt Department",
                )
            }

            state.error?.let { err ->
                Surface(
                    color = MaterialTheme.colorScheme.errorContainer,
                    contentColor = MaterialTheme.colorScheme.onErrorContainer,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = err,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(12.dp),
                    )
                }
            }

            when {
                state.isLoading -> NoteKoiLoadingState("Loading college departments...")
                state.adoptedDepartments.isEmpty() -> NoteKoiEmptyState(
                    title = "No departments adopted",
                    description = "Tap '+ Adopt Department' to link a global department to this college.",
                    icon = Icons.Outlined.Apartment,
                )
                else -> {
                    LazyColumn(
                        contentPadding = PaddingValues(bottom = 28.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        items(state.adoptedDepartments, key = { it.id }) { dept ->
                            AdminCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(
                                        modifier = Modifier.weight(1f).padding(end = 8.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Text(
                                            text = dept.name,
                                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                        )
                                        Text(
                                            text = "Adopted ${formatAdminShortDate(dept.adoptedAt)}",
                                            style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                    OutlinedButton(
                                        onClick = { onRemoveDepartment(dept.id) },
                                        enabled = !state.isMutating,
                                        shape = RoundedCornerShape(999.dp),
                                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Remove", color = MaterialTheme.colorScheme.error)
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
// 3. ADMIN_DEPARTMENTS — Departments
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminDepartmentsScreen(
    state: AdminStructureUiState,
    onSearchChange: (String) -> Unit,
    onSelectStatus: (String) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onCreateDepartment: (String, () -> Unit) -> Unit,
    onUpdateDepartment: (String, String, Boolean, () -> Unit) -> Unit,
    onDeleteDepartment: (String) -> Unit,
) {
    var showCreateSheet by remember { mutableStateOf(false) }
    var editTarget by remember { mutableStateOf<DepartmentAdminItem?>(null) }
    var deleteTarget by remember { mutableStateOf<DepartmentAdminItem?>(null) }

    if (showCreateSheet) {
        DepartmentFormSheet(
            initialDept = null,
            isMutating = state.isMutating,
            onSave = { name, _ -> onCreateDepartment(name) { showCreateSheet = false } },
            onDismiss = { showCreateSheet = false },
        )
    }

    editTarget?.let { target ->
        DepartmentFormSheet(
            initialDept = target,
            isMutating = state.isMutating,
            onSave = { name, isActive -> onUpdateDepartment(target.id, name, isActive) { editTarget = null } },
            onDismiss = { editTarget = null },
        )
    }

    deleteTarget?.let { target ->
        AdminConfirmDeleteDialog(
            title = "Deactivate Department?",
            message = "Deactivating \"${target.name}\" stops new registrations while preserving existing courses, sessions, and resources.",
            confirmLabel = "Deactivate",
            onConfirm = {
                onDeleteDepartment(target.id)
                deleteTarget = null
            },
            onDismiss = { deleteTarget = null },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            AdminSearchField(
                query = state.departmentSearch,
                onQueryChange = onSearchChange,
                placeholder = "Search departments...",
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("active" to "Active", "all" to "All").forEach { (key, label) ->
                        FilterChip(
                            selected = state.departmentStatusFilter == key,
                            onClick = { onSelectStatus(key) },
                            label = { Text(label) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
                Button(
                    onClick = { showCreateSheet = true },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Add Dept")
                }
            }
        }

        when {
            state.isDepartmentsLoading -> NoteKoiLoadingState("Loading departments...")
            state.departmentsError != null -> NoteKoiErrorState(state.departmentsError, onRetry = onRefresh)
            else -> {
                PullToRefreshBox(
                    isRefreshing = state.isDepartmentsRefreshing,
                    onRefresh = onRefresh,
                    modifier = Modifier.fillMaxSize(),
                ) {
                    if (state.visibleDepartments.isEmpty()) {
                        NoteKoiEmptyState(
                            title = "No departments found",
                            description = "Create a global department or adjust your search filter.",
                            icon = Icons.Outlined.Apartment,
                        )
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 88.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(state.visibleDepartments, key = { it.id }) { dept ->
                                AdminCard {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = dept.name,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            modifier = Modifier.weight(1f).padding(end = 8.dp),
                                        )
                                        AdminPillBadge(
                                            text = if (dept.isActive) "Active" else "Inactive",
                                            containerColor = if (dept.isActive) {
                                                MaterialTheme.colorScheme.primaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.errorContainer
                                            },
                                            contentColor = if (dept.isActive) {
                                                MaterialTheme.colorScheme.onPrimaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.onErrorContainer
                                            },
                                        )
                                    }

                                    Text(
                                        text = "${dept.collegeCount} colleges · ${dept.sessionCount} sessions · ${dept.courseCount} courses",
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { editTarget = dept },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(1f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Edit")
                                        }
                                        if (dept.isActive) {
                                            OutlinedButton(
                                                onClick = { deleteTarget = dept },
                                                shape = RoundedCornerShape(999.dp),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .defaultMinSize(minHeight = 48.dp),
                                            ) {
                                                Text("Delete", color = MaterialTheme.colorScheme.error)
                                            }
                                        }
                                    }
                                }
                            }

                            item(key = "departments_footer") {
                                PaginatedFooter(
                                    isLoading = state.isDepartmentsLoadingMore,
                                    hasMore = state.departmentsHasMore,
                                    onRetry = onLoadMore,
                                    endOfListText = "End of departments (${state.allDepartments.size})",
                                )
                                LaunchedEffect(state.visibleDepartments.size, state.departmentsHasMore) {
                                    if (state.departmentsHasMore && !state.isDepartmentsLoadingMore) {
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
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DepartmentFormSheet(
    initialDept: DepartmentAdminItem?,
    isMutating: Boolean,
    onSave: (String, Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    var name by remember(initialDept?.id) { mutableStateOf(initialDept?.name.orEmpty()) }
    var isActive by remember(initialDept?.id) { mutableStateOf(initialDept?.isActive ?: true) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text(
                text = if (initialDept == null) "Add Department" else "Edit Department",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Department name") },
                placeholder = { Text("e.g. Computer Science & Engineering") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
            if (initialDept != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Active globally", style = MaterialTheme.typography.bodyMedium)
                    Switch(checked = isActive, onCheckedChange = { isActive = it })
                }
            }
            Button(
                onClick = { onSave(name, isActive) },
                enabled = !isMutating && name.trim().length >= 2,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp),
            ) {
                Text(if (isMutating) "Saving..." else "Save Department")
            }
        }
    }
}

// =============================================================================
// 4. ADMIN_SESSIONS — Sessions (Built for 100+ Scale)
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminSessionsScreen(
    state: AdminStructureUiState,
    onSearchChange: (String) -> Unit,
    onSelectDepartmentFilter: (EntityRef?) -> Unit,
    onSelectStatus: (String) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onCreateSession: (String, String, String?, String?, () -> Unit) -> Unit,
    onUpdateSession: (String, String, String?, String?, Boolean, () -> Unit) -> Unit,
    onDeleteSession: (String) -> Unit,
) {
    var showDeptFilterPicker by remember { mutableStateOf(false) }
    var showCreateSheet by remember { mutableStateOf(false) }
    var editTarget by remember { mutableStateOf<SessionAdminItem?>(null) }
    var deleteTarget by remember { mutableStateOf<SessionAdminItem?>(null) }

    if (showDeptFilterPicker) {
        val allOption = PickerOption(id = "__ALL__", title = "All Departments", subtitle = "Show sessions across every department")
        val deptOptions = listOf(allOption) + state.allActiveDepartments.map {
            PickerOption(id = it.id, title = it.name, subtitle = "${it.sessionCount} sessions")
        }
        SearchableSingleSelectSheet(
            title = "Department Filter",
            groups = listOf(PickerGroup("Departments", deptOptions)),
            selectedId = state.sessionDeptFilter?.id ?: "__ALL__",
            onSelect = { opt ->
                if (opt.id == "__ALL__") {
                    onSelectDepartmentFilter(null)
                } else {
                    onSelectDepartmentFilter(EntityRef(opt.id, opt.title))
                }
            },
            onDismiss = { showDeptFilterPicker = false },
            totalCount = deptOptions.size,
        )
    }

    if (showCreateSheet) {
        SessionFormSheet(
            initialSession = null,
            departments = state.allActiveDepartments,
            initialDepartment = state.sessionDeptFilter,
            isMutating = state.isMutating,
            onSave = { deptId, name, start, end, _ ->
                onCreateSession(deptId, name, start, end) { showCreateSheet = false }
            },
            onDismiss = { showCreateSheet = false },
        )
    }

    editTarget?.let { target ->
        SessionFormSheet(
            initialSession = target,
            departments = state.allActiveDepartments,
            initialDepartment = EntityRef(target.departmentId, target.departmentName),
            isMutating = state.isMutating,
            onSave = { _, name, start, end, isActive ->
                onUpdateSession(target.id, name, start, end, isActive) { editTarget = null }
            },
            onDismiss = { editTarget = null },
        )
    }

    deleteTarget?.let { target ->
        AdminConfirmDeleteDialog(
            title = "Deactivate Session?",
            message = "Deactivating \"${target.name}\" (${target.departmentName}) hides it from new registrations while keeping existing student profiles.",
            confirmLabel = "Deactivate",
            onConfirm = {
                onDeleteSession(target.id)
                deleteTarget = null
            },
            onDismiss = { deleteTarget = null },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            AdminSearchField(
                query = state.sessionSearch,
                onQueryChange = onSearchChange,
                placeholder = "Search 100+ sessions...",
            )
            NoteKoiSelectorField(
                label = "Department",
                selectedTitle = state.sessionDeptFilter?.name ?: "All Departments",
                onClick = { showDeptFilterPicker = true },
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("active" to "Active", "all" to "All").forEach { (key, label) ->
                        FilterChip(
                            selected = state.sessionStatusFilter == key,
                            onClick = { onSelectStatus(key) },
                            label = { Text(label) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
                Button(
                    onClick = { showCreateSheet = true },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Add Session")
                }
            }
        }

        when {
            state.isSessionsLoading -> NoteKoiLoadingState("Loading sessions...")
            state.sessionsError != null -> NoteKoiErrorState(state.sessionsError, onRetry = onRefresh)
            else -> {
                PullToRefreshBox(
                    isRefreshing = state.isSessionsRefreshing,
                    onRefresh = onRefresh,
                    modifier = Modifier.fillMaxSize(),
                ) {
                    if (state.sessions.isEmpty()) {
                        NoteKoiEmptyState(
                            title = "No sessions found",
                            description = "Create a batch session or adjust your department/search filters.",
                            icon = Icons.Outlined.DateRange,
                        )
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 88.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(state.sessions, key = { it.id }) { session ->
                                val deptLabel = session.department?.name ?: session.departmentName
                                val dateRange = when {
                                    !session.startDate.isNullOrBlank() && !session.endDate.isNullOrBlank() ->
                                        "${session.startDate} → ${session.endDate}"
                                    !session.startDate.isNullOrBlank() -> "From ${session.startDate}"
                                    !session.endDate.isNullOrBlank() -> "Until ${session.endDate}"
                                    else -> null
                                }

                                AdminCard {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = session.name,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            modifier = Modifier.weight(1f).padding(end = 8.dp),
                                        )
                                        AdminPillBadge(
                                            text = if (session.isActive) "Active" else "Inactive",
                                            containerColor = if (session.isActive) {
                                                MaterialTheme.colorScheme.primaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.errorContainer
                                            },
                                            contentColor = if (session.isActive) {
                                                MaterialTheme.colorScheme.onPrimaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.onErrorContainer
                                            },
                                        )
                                    }

                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        if (deptLabel.isNotBlank()) {
                                            AdminPillBadge(
                                                text = deptLabel,
                                                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                                contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                            )
                                        }
                                        Text(
                                            text = "${session.studentCount} students",
                                            style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }

                                    dateRange?.let { range ->
                                        Text(
                                            text = range,
                                            style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { editTarget = session },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(1f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Edit")
                                        }
                                        if (session.isActive) {
                                            OutlinedButton(
                                                onClick = { deleteTarget = session },
                                                shape = RoundedCornerShape(999.dp),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .defaultMinSize(minHeight = 48.dp),
                                            ) {
                                                Text("Delete", color = MaterialTheme.colorScheme.error)
                                            }
                                        }
                                    }
                                }
                            }

                            item(key = "sessions_footer") {
                                PaginatedFooter(
                                    isLoading = state.isSessionsLoadingMore,
                                    error = state.sessionsPaginationError,
                                    hasMore = state.sessionsHasMore,
                                    onRetry = onLoadMore,
                                    endOfListText = "End of sessions (${state.sessionsTotal})",
                                )
                                LaunchedEffect(state.sessions.size, state.sessionsHasMore) {
                                    if (state.sessionsHasMore && !state.isSessionsLoadingMore && state.sessionsPaginationError == null) {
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
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SessionFormSheet(
    initialSession: SessionAdminItem?,
    departments: List<DepartmentAdminItem>,
    initialDepartment: EntityRef?,
    isMutating: Boolean,
    onSave: (String, String, String?, String?, Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    val isEdit = initialSession != null
    var selectedDept by remember(initialSession?.id) {
        mutableStateOf(
            initialSession?.let { EntityRef(it.departmentId, it.department?.name ?: it.departmentName) }
                ?: initialDepartment,
        )
    }
    var showDeptPicker by remember { mutableStateOf(false) }
    var name by remember(initialSession?.id) { mutableStateOf(initialSession?.name.orEmpty()) }
    var startDate by remember(initialSession?.id) { mutableStateOf(initialSession?.startDate.orEmpty()) }
    var endDate by remember(initialSession?.id) { mutableStateOf(initialSession?.endDate.orEmpty()) }
    var isActive by remember(initialSession?.id) { mutableStateOf(initialSession?.isActive ?: true) }
    val dateError = remember(startDate, endDate) { validateSessionDates(startDate, endDate) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    if (showDeptPicker && !isEdit) {
        val options = departments.map { PickerOption(id = it.id, title = it.name) }
        SearchableSingleSelectSheet(
            title = "Select Department",
            groups = listOf(PickerGroup("Active Departments", options)),
            selectedId = selectedDept?.id,
            onSelect = { opt -> selectedDept = EntityRef(opt.id, opt.title) },
            onDismiss = { showDeptPicker = false },
            totalCount = options.size,
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                text = if (isEdit) "Edit Session" else "Add Session",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            )
            NoteKoiSelectorField(
                label = "Department",
                selectedTitle = selectedDept?.name,
                placeholder = "Choose department",
                enabled = !isEdit,
                onClick = { showDeptPicker = true },
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Session name") },
                placeholder = { Text("e.g. 2024-25") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedTextField(
                    value = startDate,
                    onValueChange = { startDate = it },
                    label = { Text("Start Date") },
                    placeholder = { Text("YYYY-MM-DD") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = endDate,
                    onValueChange = { endDate = it },
                    label = { Text("End Date") },
                    placeholder = { Text("YYYY-MM-DD") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                )
            }
            dateError?.let { err ->
                Text(
                    text = err,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error,
                )
            }
            if (isEdit) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Active for registrations", style = MaterialTheme.typography.bodyMedium)
                    Switch(checked = isActive, onCheckedChange = { isActive = it })
                }
            }
            Button(
                onClick = {
                    val deptId = selectedDept?.id ?: return@Button
                    onSave(deptId, name, startDate, endDate, isActive)
                },
                enabled = !isMutating && selectedDept != null && name.trim().length >= 2 && dateError == null,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp),
            ) {
                Text(if (isMutating) "Saving..." else "Save Session")
            }
        }
    }
}

// =============================================================================
// 5. ADMIN_COURSES — Courses
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminCoursesScreen(
    state: AdminStructureUiState,
    onSearchChange: (String) -> Unit,
    onSelectDepartmentFilter: (EntityRef?) -> Unit,
    onSelectSemesterFilter: (Int?) -> Unit,
    onSelectStatus: (String) -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onCreateCourse: (String, String, String?, Int?, () -> Unit) -> Unit,
    onUpdateCourse: (String, String, String?, Int?, Boolean, () -> Unit) -> Unit,
    onDeleteCourse: (String) -> Unit,
) {
    var showDeptPicker by remember { mutableStateOf(false) }
    var showSemPicker by remember { mutableStateOf(false) }
    var showCreateSheet by remember { mutableStateOf(false) }
    var editTarget by remember { mutableStateOf<CourseAdminItem?>(null) }
    var deleteTarget by remember { mutableStateOf<CourseAdminItem?>(null) }

    if (showDeptPicker) {
        val allOption = PickerOption(id = "__ALL__", title = "All Departments")
        val options = listOf(allOption) + state.allActiveDepartments.map {
            PickerOption(id = it.id, title = it.name, subtitle = "${it.courseCount} courses")
        }
        SearchableSingleSelectSheet(
            title = "Department Filter",
            groups = listOf(PickerGroup("Departments", options)),
            selectedId = state.courseDeptFilter?.id ?: "__ALL__",
            onSelect = { opt ->
                onSelectDepartmentFilter(if (opt.id == "__ALL__") null else EntityRef(opt.id, opt.title))
            },
            onDismiss = { showDeptPicker = false },
            totalCount = options.size,
        )
    }

    if (showSemPicker) {
        val semOptions = listOf(PickerOption("__ALL__", "All Semesters")) + (1..12).map { num ->
            PickerOption(num.toString(), "Semester $num")
        }
        SearchableSingleSelectSheet(
            title = "Semester Filter",
            groups = listOf(PickerGroup("Semesters", semOptions)),
            selectedId = state.courseSemesterFilter?.toString() ?: "__ALL__",
            onSelect = { opt ->
                onSelectSemesterFilter(if (opt.id == "__ALL__") null else opt.id.toIntOrNull())
            },
            onDismiss = { showSemPicker = false },
            totalCount = semOptions.size,
        )
    }

    if (showCreateSheet) {
        CourseFormSheet(
            initialCourse = null,
            departments = state.allActiveDepartments,
            initialDepartment = state.courseDeptFilter,
            isMutating = state.isMutating,
            onSave = { deptId, name, desc, sem, _ ->
                onCreateCourse(deptId, name, desc, sem) { showCreateSheet = false }
            },
            onDismiss = { showCreateSheet = false },
        )
    }

    editTarget?.let { target ->
        CourseFormSheet(
            initialCourse = target,
            departments = state.allActiveDepartments,
            initialDepartment = EntityRef(target.departmentId, target.departmentName),
            isMutating = state.isMutating,
            onSave = { _, name, desc, sem, isActive ->
                onUpdateCourse(target.id, name, desc, sem, isActive) { editTarget = null }
            },
            onDismiss = { editTarget = null },
        )
    }

    deleteTarget?.let { target ->
        AdminConfirmDeleteDialog(
            title = "Deactivate Course?",
            message = "Deactivating \"${target.name}\" removes it from future uploads while keeping existing resources.",
            confirmLabel = "Deactivate",
            onConfirm = {
                onDeleteCourse(target.id)
                deleteTarget = null
            },
            onDismiss = { deleteTarget = null },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            AdminSearchField(
                query = state.courseSearch,
                onQueryChange = onSearchChange,
                placeholder = "Search courses...",
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NoteKoiSelectorField(
                    label = "Department",
                    selectedTitle = state.courseDeptFilter?.name ?: "All Departments",
                    onClick = { showDeptPicker = true },
                    modifier = Modifier.weight(1.4f),
                )
                NoteKoiSelectorField(
                    label = "Semester",
                    selectedTitle = state.courseSemesterFilter?.let { "Sem $it" } ?: "All",
                    onClick = { showSemPicker = true },
                    modifier = Modifier.weight(1f),
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("active" to "Active", "all" to "All").forEach { (key, label) ->
                        FilterChip(
                            selected = state.courseStatusFilter == key,
                            onClick = { onSelectStatus(key) },
                            label = { Text(label) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
                Button(
                    onClick = { showCreateSheet = true },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Add Course")
                }
            }
        }

        when {
            state.isCoursesLoading -> NoteKoiLoadingState("Loading courses...")
            state.coursesError != null -> NoteKoiErrorState(state.coursesError, onRetry = onRefresh)
            else -> {
                PullToRefreshBox(
                    isRefreshing = state.isCoursesRefreshing,
                    onRefresh = onRefresh,
                    modifier = Modifier.fillMaxSize(),
                ) {
                    if (state.visibleCourses.isEmpty()) {
                        NoteKoiEmptyState(
                            title = "No courses found",
                            description = "Create a course or adjust your filters.",
                            icon = Icons.AutoMirrored.Outlined.MenuBook,
                        )
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 88.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(state.visibleCourses, key = { it.id }) { course ->
                                AdminCard {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = course.name,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            modifier = Modifier.weight(1f).padding(end = 8.dp),
                                        )
                                        AdminPillBadge(
                                            text = if (course.isActive) "Active" else "Inactive",
                                            containerColor = if (course.isActive) {
                                                MaterialTheme.colorScheme.primaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.errorContainer
                                            },
                                            contentColor = if (course.isActive) {
                                                MaterialTheme.colorScheme.onPrimaryContainer
                                            } else {
                                                MaterialTheme.colorScheme.onErrorContainer
                                            },
                                        )
                                    }

                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        if (course.departmentName.isNotBlank()) {
                                            AdminPillBadge(
                                                text = course.departmentName,
                                                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                                contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                            )
                                        }
                                        course.semester?.let { sem ->
                                            AdminPillBadge(
                                                text = "Sem $sem",
                                                containerColor = MaterialTheme.colorScheme.tertiaryContainer,
                                                contentColor = MaterialTheme.colorScheme.onTertiaryContainer,
                                            )
                                        }
                                        Text(
                                            text = "${course.resourceCount} files",
                                            style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }

                                    course.description?.takeIf { it.isNotBlank() }?.let { desc ->
                                        Text(
                                            text = desc,
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { editTarget = course },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(1f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Edit")
                                        }
                                        if (course.isActive) {
                                            OutlinedButton(
                                                onClick = { deleteTarget = course },
                                                shape = RoundedCornerShape(999.dp),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .defaultMinSize(minHeight = 48.dp),
                                            ) {
                                                Text("Delete", color = MaterialTheme.colorScheme.error)
                                            }
                                        }
                                    }
                                }
                            }

                            item(key = "courses_footer") {
                                PaginatedFooter(
                                    isLoading = state.isCoursesLoadingMore,
                                    hasMore = state.coursesHasMore,
                                    onRetry = onLoadMore,
                                    endOfListText = "End of courses (${state.allCourses.size})",
                                )
                                LaunchedEffect(state.visibleCourses.size, state.coursesHasMore) {
                                    if (state.coursesHasMore && !state.isCoursesLoadingMore) {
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
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CourseFormSheet(
    initialCourse: CourseAdminItem?,
    departments: List<DepartmentAdminItem>,
    initialDepartment: EntityRef?,
    isMutating: Boolean,
    onSave: (String, String, String?, Int?, Boolean) -> Unit,
    onDismiss: () -> Unit,
) {
    val isEdit = initialCourse != null
    var selectedDept by remember(initialCourse?.id) {
        mutableStateOf(
            initialCourse?.let { EntityRef(it.departmentId, it.departmentName) } ?: initialDepartment,
        )
    }
    var showDeptPicker by remember { mutableStateOf(false) }
    var name by remember(initialCourse?.id) { mutableStateOf(initialCourse?.name.orEmpty()) }
    var semesterText by remember(initialCourse?.id) { mutableStateOf(initialCourse?.semester?.toString().orEmpty()) }
    var description by remember(initialCourse?.id) { mutableStateOf(initialCourse?.description.orEmpty()) }
    var isActive by remember(initialCourse?.id) { mutableStateOf(initialCourse?.isActive ?: true) }
    val parsedSemester = semesterText.trim().takeIf { it.isNotEmpty() }?.toIntOrNull()
    val semesterInvalid = semesterText.trim().isNotEmpty() && (parsedSemester == null || parsedSemester !in 1..12)
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    if (showDeptPicker && !isEdit) {
        val options = departments.map { PickerOption(id = it.id, title = it.name) }
        SearchableSingleSelectSheet(
            title = "Select Department",
            groups = listOf(PickerGroup("Active Departments", options)),
            selectedId = selectedDept?.id,
            onSelect = { opt -> selectedDept = EntityRef(opt.id, opt.title) },
            onDismiss = { showDeptPicker = false },
            totalCount = options.size,
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                text = if (isEdit) "Edit Course" else "Add Course",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            )
            NoteKoiSelectorField(
                label = "Department",
                selectedTitle = selectedDept?.name,
                placeholder = "Choose department",
                enabled = !isEdit,
                onClick = { showDeptPicker = true },
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Course name") },
                placeholder = { Text("e.g. CSE-301 Data Structures") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = semesterText,
                onValueChange = { semesterText = it.filter { ch -> ch.isDigit() } },
                label = { Text("Semester (optional, 1–12)") },
                placeholder = { Text("e.g. 5") },
                singleLine = true,
                isError = semesterInvalid,
                supportingText = if (semesterInvalid) {
                    { Text("Enter a number between 1 and 12") }
                } else null,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = description,
                onValueChange = { description = it },
                label = { Text("Description (optional)") },
                minLines = 2,
                maxLines = 4,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
            if (isEdit) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Active for uploads", style = MaterialTheme.typography.bodyMedium)
                    Switch(checked = isActive, onCheckedChange = { isActive = it })
                }
            }
            Button(
                onClick = {
                    val deptId = selectedDept?.id ?: return@Button
                    onSave(deptId, name, description, parsedSemester, isActive)
                },
                enabled = !isMutating && selectedDept != null && name.trim().length >= 2 && !semesterInvalid,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp),
            ) {
                Text(if (isMutating) "Saving..." else "Save Course")
            }
        }
    }
}

// =============================================================================
// 6. ADMIN_SEMESTERS — Fixed Global Semesters 1–8
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminSemestersScreen(
    state: AdminStructureUiState,
    onRefresh: () -> Unit,
    onRenameSemester: (String, String) -> Unit,
) {
    var renameTarget by remember { mutableStateOf<SemesterItem?>(null) }

    renameTarget?.let { sem ->
        var nextName by remember(sem.id) { mutableStateOf(sem.name) }
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = "Rename Semester ${sem.number}",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Semesters 1–8 are fixed global buckets. Renaming updates catalog navigation for all colleges.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedTextField(
                        value = nextName,
                        onValueChange = { nextName = it },
                        label = { Text("Semester title") },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onRenameSemester(sem.id, nextName)
                        renameTarget = null
                    },
                    enabled = nextName.trim().length >= 2,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Save")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { renameTarget = null },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    when {
        state.isSemestersLoading -> NoteKoiLoadingState("Loading global semesters...")
        state.semestersError != null -> NoteKoiErrorState(state.semestersError, onRetry = onRefresh)
        else -> {
            PullToRefreshBox(
                isRefreshing = state.isSemestersRefreshing,
                onRefresh = onRefresh,
                modifier = Modifier.fillMaxSize(),
            ) {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 88.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    item(key = "semesters_banner") {
                        Card(
                            shape = RoundedCornerShape(20.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(16.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Info,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                )
                                Text(
                                    text = "Semesters 1–8 are fixed global buckets across NoteKoi and cannot be created or deleted.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                                )
                            }
                        }
                    }

                    items(state.semesters, key = { it.id }) { sem ->
                        AdminCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                                ) {
                                    AdminPillBadge(
                                        text = "SEM ${sem.number}",
                                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                    )
                                    Text(
                                        text = sem.name,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    )
                                }
                                OutlinedButton(
                                    onClick = { renameTarget = sem },
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                ) {
                                    Text("Rename")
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
// 7. ADMIN_CATALOG — Global Semester × Department Catalog
// =============================================================================
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminCatalogScreen(
    state: AdminStructureUiState,
    onSelectSemester: (SemesterItem) -> Unit,
    onSelectDepartment: (EntityRef) -> Unit,
    onRefresh: () -> Unit,
    onAddCatalogCourse: (String, String, String?, String?, () -> Unit) -> Unit,
    onRenameCatalogCourse: (String, String) -> Unit,
    onDeleteCatalogCourse: (String) -> Unit,
) {
    var showSemPicker by remember { mutableStateOf(false) }
    var showDeptPicker by remember { mutableStateOf(false) }
    var showAddSheet by remember { mutableStateOf(false) }
    var renameTarget by remember { mutableStateOf<SemesterCourseItem?>(null) }
    var deleteTarget by remember { mutableStateOf<SemesterCourseItem?>(null) }

    if (showSemPicker) {
        val options = state.semesters.map { PickerOption(it.id, it.name, badge = "SEM ${it.number}") }
        SearchableSingleSelectSheet(
            title = "Select Semester",
            groups = listOf(PickerGroup("Semesters 1–8", options)),
            selectedId = state.selectedCatalogSemester?.id,
            onSelect = { opt ->
                state.semesters.firstOrNull { it.id == opt.id }?.let(onSelectSemester)
            },
            onDismiss = { showSemPicker = false },
            totalCount = options.size,
        )
    }

    if (showDeptPicker) {
        val options = state.allActiveDepartments.map { PickerOption(it.id, it.name) }
        SearchableSingleSelectSheet(
            title = "Select Department",
            groups = listOf(PickerGroup("Active Departments", options)),
            selectedId = state.selectedCatalogDepartment?.id,
            onSelect = { opt -> onSelectDepartment(EntityRef(opt.id, opt.title)) },
            onDismiss = { showDeptPicker = false },
            totalCount = options.size,
        )
    }

    val selectedSem = state.selectedCatalogSemester
    val selectedDept = state.selectedCatalogDepartment

    if (showAddSheet && selectedSem != null && selectedDept != null) {
        AddCatalogCourseSheet(
            semester = selectedSem,
            department = selectedDept,
            departmentCourses = state.catalogDepartmentCourses,
            existingCourseIds = state.catalogEntries.map { it.courseId }.toSet(),
            isMutating = state.isMutating,
            onSubmit = { courseId, newCourseName ->
                onAddCatalogCourse(selectedSem.id, selectedDept.id, courseId, newCourseName) {
                    showAddSheet = false
                }
            },
            onDismiss = { showAddSheet = false },
        )
    }

    renameTarget?.let { entry ->
        var nextName by remember(entry.id) { mutableStateOf(entry.displayName()) }
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = "Rename Catalog Course",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                )
            },
            text = {
                OutlinedTextField(
                    value = nextName,
                    onValueChange = { nextName = it },
                    label = { Text("Course name") },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onRenameCatalogCourse(entry.id, nextName)
                        renameTarget = null
                    },
                    enabled = nextName.trim().length >= 2,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Save")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { renameTarget = null },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    deleteTarget?.let { entry ->
        AdminConfirmDeleteDialog(
            title = "Remove from Catalog?",
            message = "Remove \"${entry.displayName()}\" from ${selectedSem?.name.orEmpty()} (${selectedDept?.name.orEmpty()})? Catalog entries with existing files cannot be removed.",
            confirmLabel = "Remove",
            onConfirm = {
                onDeleteCatalogCourse(entry.id)
                deleteTarget = null
            },
            onDismiss = { deleteTarget = null },
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NoteKoiSelectorField(
                    label = "Semester (1–8)",
                    selectedTitle = selectedSem?.let { "Sem ${it.number} · ${it.name}" },
                    placeholder = "Choose semester",
                    onClick = { showSemPicker = true },
                    modifier = Modifier.weight(1f),
                )
                NoteKoiSelectorField(
                    label = "Department",
                    selectedTitle = selectedDept?.name,
                    placeholder = "Choose dept",
                    onClick = { showDeptPicker = true },
                    modifier = Modifier.weight(1f),
                )
            }

            if (selectedSem != null && selectedDept != null) {
                Button(
                    onClick = { showAddSheet = true },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("+ Add Course to Catalog")
                }
            }
        }

        when {
            selectedSem == null || selectedDept == null -> NoteKoiEmptyState(
                title = "Select Semester & Department",
                description = "Choose a global semester and department above to manage catalog courses.",
                icon = Icons.Outlined.Public,
            )
            state.isCatalogLoading -> NoteKoiLoadingState("Loading catalog courses...")
            state.catalogError != null -> NoteKoiErrorState(state.catalogError, onRetry = onRefresh)
            else -> {
                PullToRefreshBox(
                    isRefreshing = state.isCatalogRefreshing,
                    onRefresh = onRefresh,
                    modifier = Modifier.fillMaxSize(),
                ) {
                    if (state.catalogEntries.isEmpty()) {
                        NoteKoiEmptyState(
                            title = "No courses in catalog",
                            description = "Tap '+ Add Course to Catalog' to link an existing course or create a new one.",
                            icon = Icons.AutoMirrored.Outlined.MenuBook,
                        )
                    } else {
                        LazyColumn(
                            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 88.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(state.catalogEntries, key = { it.id }) { entry ->
                                val teachersLabel = if (entry.teacherNames.isEmpty()) {
                                    "0 linked teachers"
                                } else {
                                    "${entry.teacherNames.size} teacher(s): ${entry.teacherNames.joinToString(", ")}"
                                }

                                AdminCard {
                                    Text(
                                        text = entry.displayName(),
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    )
                                    Text(
                                        text = teachersLabel,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        AdminPillBadge(
                                            text = "${entry.categories.size} categories",
                                            containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                        )
                                        AdminPillBadge(
                                            text = "${entry.fileCount} files",
                                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                        )
                                    }
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        OutlinedButton(
                                            onClick = { renameTarget = entry },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(1f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Rename")
                                        }
                                        OutlinedButton(
                                            onClick = { deleteTarget = entry },
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier
                                                .weight(1f)
                                                .defaultMinSize(minHeight = 48.dp),
                                        ) {
                                            Text("Remove", color = MaterialTheme.colorScheme.error)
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
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AddCatalogCourseSheet(
    semester: SemesterItem,
    department: EntityRef,
    departmentCourses: List<CourseAdminItem>,
    existingCourseIds: Set<String>,
    isMutating: Boolean,
    onSubmit: (courseId: String?, newCourseName: String?) -> Unit,
    onDismiss: () -> Unit,
) {
    var mode by remember { mutableIntStateOf(0) } // 0 = Link Existing, 1 = Create New
    var selectedCourse by remember { mutableStateOf<CourseAdminItem?>(null) }
    var showCoursePicker by remember { mutableStateOf(false) }
    var newCourseName by remember { mutableStateOf("") }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    val linkableCourses = remember(departmentCourses, existingCourseIds) {
        departmentCourses.filter { it.isActive && it.id !in existingCourseIds }
    }

    if (showCoursePicker) {
        val options = linkableCourses.map { c ->
            PickerOption(
                id = c.id,
                title = c.name,
                subtitle = c.semester?.let { "Default Sem $it" } ?: "Department course",
            )
        }
        SearchableSingleSelectSheet(
            title = "Select Department Course",
            groups = listOf(PickerGroup("${department.name} Courses", options)),
            selectedId = selectedCourse?.id,
            onSelect = { opt ->
                selectedCourse = linkableCourses.firstOrNull { it.id == opt.id }
            },
            onDismiss = { showCoursePicker = false },
            totalCount = options.size,
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Add Course to Catalog",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = "Sem ${semester.number} (${semester.name}) · ${department.name}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                SegmentedButton(
                    selected = mode == 0,
                    onClick = { mode = 0 },
                    shape = SegmentedButtonDefaults.itemShape(index = 0, count = 2),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Link Existing")
                }
                SegmentedButton(
                    selected = mode == 1,
                    onClick = { mode = 1 },
                    shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Create New")
                }
            }

            if (mode == 0) {
                NoteKoiSelectorField(
                    label = "Existing Course in ${department.name}",
                    selectedTitle = selectedCourse?.name,
                    placeholder = if (linkableCourses.isEmpty()) "No unlinked courses available" else "Choose course",
                    enabled = linkableCourses.isNotEmpty(),
                    onClick = { showCoursePicker = true },
                )
            } else {
                OutlinedTextField(
                    value = newCourseName,
                    onValueChange = { newCourseName = it },
                    label = { Text("New course name") },
                    placeholder = { Text("e.g. CSE-405 Compiler Design") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            val canSubmit = if (mode == 0) selectedCourse != null else newCourseName.trim().length >= 2
            Button(
                onClick = {
                    if (mode == 0) {
                        onSubmit(selectedCourse?.id, null)
                    } else {
                        onSubmit(null, newCourseName.trim())
                    }
                },
                enabled = !isMutating && canSubmit,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp),
            ) {
                Text(if (isMutating) "Adding..." else "Add to Catalog")
            }
        }
    }
}

// =============================================================================
// PREVIEWS
// =============================================================================

@Preview(
    name = "Admin Colleges & Adoption Sheet (Warm Paper Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
)
@Composable
fun AdminCollegesAndAdoptionLightPreview() {
    val sampleCollege = CollegeAdminItem(
        id = "col-1",
        name = "Rajshahi University of Engineering & Technology",
        isActive = true,
        departmentCount = 3,
        studentCount = 420,
    )
    NoteKoiTheme(darkTheme = false) {
        Box(modifier = Modifier.fillMaxSize()) {
            AdminCollegesScreen(
                state = AdminStructureUiState(
                    allColleges = listOf(
                        sampleCollege,
                        CollegeAdminItem(
                            id = "col-2",
                            name = "Dhaka Engineering College",
                            isActive = false,
                            departmentCount = 1,
                            studentCount = 18,
                        ),
                    ),
                ),
                onSearchChange = {},
                onSelectStatus = {},
                onRefresh = {},
                onLoadMore = {},
                onCreateCollege = { _, _ -> },
                onUpdateCollege = { _, _, _, _ -> },
                onDeleteCollege = {},
                onOpenDepartments = {},
                onDismissDepartments = {},
                onAdoptDepartment = { _, _ -> },
                onRemoveCollegeDepartment = { _, _ -> },
            )
            ManageCollegeDepartmentsSheet(
                college = sampleCollege,
                state = ManageCollegeDepartmentsState(
                    college = sampleCollege,
                    adoptedDepartments = listOf(
                        CollegeDepartmentLink("d1", "Computer Science & Engineering", true, "2026-01-10T00:00:00Z"),
                        CollegeDepartmentLink("d2", "Electrical & Electronic Engineering", true, "2026-01-12T00:00:00Z"),
                    ),
                    availableDepartments = listOf(
                        DepartmentAdminItem("d3", "Mechanical Engineering"),
                    ),
                    studentCount = 420,
                    teacherCount = 24,
                ),
                onAdoptDepartment = {},
                onRemoveDepartment = {},
                onDismiss = {},
            )
        }
    }
}

@Preview(
    name = "Admin Sessions 100+ Scale (Pine Charcoal Dark)",
    showBackground = true,
    widthDp = 390,
    heightDp = 844,
    uiMode = Configuration.UI_MODE_NIGHT_YES,
)
@Composable
fun AdminSessionsScaleDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        AdminSessionsScreen(
            state = AdminStructureUiState(
                sessionDeptFilter = EntityRef("d1", "Computer Science & Engineering"),
                sessionsTotal = 128,
                sessionsHasMore = true,
                sessions = listOf(
                    SessionAdminItem(
                        id = "s1",
                        name = "2024-25",
                        startDate = "2024-09-01",
                        endDate = "2025-06-30",
                        isActive = true,
                        departmentId = "d1",
                        departmentName = "Computer Science & Engineering",
                        studentCount = 115,
                    ),
                    SessionAdminItem(
                        id = "s2",
                        name = "2023-24",
                        startDate = "2023-09-01",
                        endDate = "2024-06-30",
                        isActive = true,
                        departmentId = "d1",
                        departmentName = "Computer Science & Engineering",
                        studentCount = 122,
                    ),
                    SessionAdminItem(
                        id = "s3",
                        name = "2021-22",
                        startDate = "2021-09-01",
                        endDate = "2022-06-30",
                        isActive = false,
                        departmentId = "d1",
                        departmentName = "Computer Science & Engineering",
                        studentCount = 96,
                    ),
                ),
            ),
            onSearchChange = {},
            onSelectDepartmentFilter = {},
            onSelectStatus = {},
            onRefresh = {},
            onLoadMore = {},
            onCreateSession = { _, _, _, _, _ -> },
            onUpdateSession = { _, _, _, _, _, _ -> },
            onDeleteSession = {},
        )
    }
}
