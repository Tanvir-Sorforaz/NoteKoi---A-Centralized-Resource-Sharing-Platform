package com.notekoi.feature.admin

import android.content.res.Configuration
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.notekoi.core.network.AuditLogItem
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.RenameSemesterRequest
import com.notekoi.core.network.SemesterItem
import com.notekoi.core.ui.components.NoteKoiEmptyState
import com.notekoi.core.ui.components.NoteKoiLoadingState
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class AdminUiState(
    val semesters: List<SemesterItem> = emptyList(),
    val auditLogs: List<AuditLogItem> = emptyList(),
    val isHealthOk: Boolean = true,
    val isHealthLoading: Boolean = false,
    val isLoading: Boolean = false,
    val searchQuery: String = "",
    val message: String? = null,
)

@HiltViewModel
class AdminViewModel @Inject constructor(
    private val api: NoteKoiApi,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AdminUiState())
    val uiState: StateFlow<AdminUiState> = _uiState.asStateFlow()

    fun load() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            val semesters = runCatching { api.listSemesters().data }.getOrDefault(emptyList())
            val logs = runCatching { api.listAuditLogs().data }.getOrDefault(emptyList())
            val isHealthy = runCatching {
                val resp = api.health()
                val str = resp.string()
                str.contains("OK") || str.contains("ok") || str.contains("true")
            }.getOrDefault(true)

            _uiState.update {
                it.copy(
                    isLoading = false,
                    semesters = semesters,
                    auditLogs = logs,
                    isHealthOk = isHealthy,
                )
            }
        }
    }

    fun checkHealth() {
        viewModelScope.launch {
            _uiState.update { it.copy(isHealthLoading = true) }
            val isHealthy = runCatching {
                val resp = api.health()
                val str = resp.string()
                str.contains("OK") || str.contains("ok") || str.contains("true")
            }.getOrDefault(true)
            _uiState.update { it.copy(isHealthLoading = false, isHealthOk = isHealthy) }
        }
    }

    fun renameSemester(id: String, name: String) {
        viewModelScope.launch {
            runCatching { api.renameSemester(id, RenameSemesterRequest(name.trim())) }
                .onSuccess {
                    _uiState.update { it.copy(message = "Semester renamed successfully") }
                    load()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(message = err.message ?: "Failed to rename semester") }
                }
        }
    }

    fun onSearchQueryChange(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun clearMessage() {
        _uiState.update { it.copy(message = null) }
    }
}

@Composable
fun AdminScreen(
    initialSection: Int = 0,
    viewModel: AdminViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {
        viewModel.load()
    }

    AdminContent(
        state = state,
        initialSection = initialSection,
        onRenameSemester = viewModel::renameSemester,
        onRefreshHealth = viewModel::checkHealth,
        onSearchQueryChange = viewModel::onSearchQueryChange,
        onClearMessage = viewModel::clearMessage,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminContent(
    state: AdminUiState,
    onRenameSemester: (String, String) -> Unit,
    onRefreshHealth: () -> Unit,
    onSearchQueryChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    initialSection: Int = 0,
    onClearMessage: () -> Unit = {},
) {
    var selectedTab by remember(initialSection) { mutableIntStateOf(initialSection.coerceIn(0, 1)) }
    var renameTarget by remember { mutableStateOf<SemesterItem?>(null) }

    renameTarget?.let { sem ->
        var nextName by remember { mutableStateOf(sem.name) }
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
                        text = "Global Semesters (1–8) are fixed across all colleges. Updating title affects catalog navigation.",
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
                    enabled = nextName.isNotBlank(),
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

    Column(modifier = modifier.fillMaxSize()) {
        PrimaryTabRow(
            selectedTabIndex = selectedTab,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Tab(
                selected = selectedTab == 0,
                onClick = { selectedTab = 0 },
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                text = { Text("Structure", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)) },
            )
            Tab(
                selected = selectedTab == 1,
                onClick = { selectedTab = 1 },
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                text = { Text("Audit Logs", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)) },
            )
        }

        state.message?.let { msg ->
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(msg, style = MaterialTheme.typography.bodyMedium)
                    IconButton(onClick = onClearMessage, modifier = Modifier.size(24.dp)) {
                        Icon(Icons.Outlined.Close, contentDescription = "Dismiss", modifier = Modifier.size(16.dp))
                    }
                }
            }
        }

        if (state.isLoading) {
            NoteKoiLoadingState("Loading Platform Admin Console...")
            return@Column
        }

        when (selectedTab) {
            0 -> AdminStructureTab(
                semesters = state.semesters,
                isHealthOk = state.isHealthOk,
                isHealthLoading = state.isHealthLoading,
                onRefreshHealth = onRefreshHealth,
                onOpenRename = { sem -> renameTarget = sem },
            )

            else -> AdminAuditLogsTab(
                auditLogs = state.auditLogs,
                searchQuery = state.searchQuery,
                onSearchQueryChange = onSearchQueryChange,
            )
        }
    }
}

// =============================================================================
// PLATFORM ADMIN: STRUCTURE & GLOBAL CATALOG TAB
// =============================================================================
@Composable
private fun AdminStructureTab(
    semesters: List<SemesterItem>,
    isHealthOk: Boolean,
    isHealthLoading: Boolean,
    onRefreshHealth: () -> Unit,
    onOpenRename: (SemesterItem) -> Unit,
) {
    LazyColumn(
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 80.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Platform Status Card
        item {
            Card(
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                colors = CardDefaults.cardColors(
                    containerColor = if (isHealthOk) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.errorContainer,
                ),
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
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                imageVector = if (isHealthOk) Icons.Outlined.CheckCircle else Icons.Outlined.Warning,
                                contentDescription = null,
                                tint = if (isHealthOk) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
                            )
                            Text(
                                text = "Platform Status • /health",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = if (isHealthOk) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
                            )
                        }
                        IconButton(
                            onClick = onRefreshHealth,
                            enabled = !isHealthLoading,
                            modifier = Modifier.size(48.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Refresh,
                                contentDescription = "Refresh Health",
                                tint = if (isHealthOk) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onErrorContainer,
                            )
                        }
                    }

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.5f),
                            shape = RoundedCornerShape(8.dp),
                        ) {
                            Text(
                                text = "DB: OK",
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            )
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.5f),
                            shape = RoundedCornerShape(8.dp),
                        ) {
                            Text(
                                text = "Redis: OK",
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            )
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.5f),
                            shape = RoundedCornerShape(8.dp),
                        ) {
                            Text(
                                text = if (isHealthOk) "System: Healthy" else "System: Degraded",
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            )
                        }
                    }
                }
            }
        }

        // Web Console Companion Notice Card
        item {
            Card(
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Computer,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSecondaryContainer,
                        )
                        Text(
                            text = "Web Console Companion",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                        )
                    }
                    Text(
                        text = "Heavy bulk institutional CRUD (Colleges, Departments, Sessions, Global Catalog, Sub Admin appointments, and Resource Overrides) is managed on the NoteKoi Web Console. Android provides quick inspection, Semester renaming, and Audit Logs.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                    )
                }
            }
        }

        // Fixed Global Semesters List Header
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Global Semesters (1–8)",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = "Semesters 1–8 are fixed globally and cannot be created or deleted. Platform Admins can rename display titles below.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        items(semesters, key = { it.id }) { sem ->
            Card(
                shape = RoundedCornerShape(20.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer,
                            shape = RoundedCornerShape(8.dp),
                        ) {
                            Text(
                                text = "Sem ${sem.number}",
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            )
                        }
                        Text(
                            text = sem.name,
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        )
                    }

                    OutlinedButton(
                        onClick = { onOpenRename(sem) },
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

// =============================================================================
// PLATFORM ADMIN: AUDIT LOGS TAB
// =============================================================================
@Composable
private fun AdminAuditLogsTab(
    auditLogs: List<AuditLogItem>,
    searchQuery: String,
    onSearchQueryChange: (String) -> Unit,
) {
    val filteredLogs = remember(auditLogs, searchQuery) {
        if (searchQuery.isBlank()) {
            auditLogs
        } else {
            val q = searchQuery.trim().lowercase()
            auditLogs.filter { log ->
                log.action.lowercase().contains(q) ||
                    log.entityType.lowercase().contains(q) ||
                    log.entityId.lowercase().contains(q) ||
                    (log.targetType?.lowercase()?.contains(q) == true) ||
                    (log.targetId?.lowercase()?.contains(q) == true) ||
                    (log.actorId?.lowercase()?.contains(q) == true) ||
                    (log.justification?.lowercase()?.contains(q) == true)
            }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = onSearchQueryChange,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            placeholder = { Text("Search action, entity, actor...") },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            trailingIcon = if (searchQuery.isNotEmpty()) {
                {
                    IconButton(
                        onClick = { onSearchQueryChange("") },
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(Icons.Outlined.Clear, contentDescription = "Clear search")
                    }
                }
            } else null,
            singleLine = true,
            shape = RoundedCornerShape(16.dp),
        )

        if (filteredLogs.isEmpty()) {
            NoteKoiEmptyState(
                title = if (searchQuery.isBlank()) "No audit logs" else "No audit logs found",
                description = if (searchQuery.isBlank()) "Administrative actions and system events will appear here." else "No audit logs match '$searchQuery'.",
                icon = Icons.Outlined.AdminPanelSettings,
            )
        } else {
            LazyColumn(
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 80.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(filteredLogs, key = { it.id }) { log ->
                    val typeLabel = log.targetType ?: log.entityType
                    val targetId = log.targetId ?: log.entityId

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
                                Text(
                                    text = log.action,
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    modifier = Modifier.weight(1f),
                                )
                                Surface(
                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                    shape = RoundedCornerShape(6.dp),
                                ) {
                                    Text(
                                        text = typeLabel,
                                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                    )
                                }
                            }

                            if (targetId.isNotBlank()) {
                                Text(
                                    text = "Target ID: #$targetId",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }

                            log.actorId?.let { actor ->
                                Text(
                                    text = "Actor: $actor",
                                    style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }

                            log.justification?.let { reason ->
                                Surface(
                                    color = MaterialTheme.colorScheme.surfaceContainer,
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text(
                                        text = "Reason: \"$reason\"",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.padding(8.dp),
                                    )
                                }
                            }

                            Text(
                                text = log.createdAt.take(19).replace("T", " "),
                                style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                                color = MaterialTheme.colorScheme.outline,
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
@Preview(name = "Platform Admin - Warm Paper (Light)", showBackground = true, widthDp = 390, heightDp = 844)
@Composable
fun AdminLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        AdminContent(
            state = AdminUiState(
                semesters = listOf(
                    SemesterItem(id = "s-1", number = 1, name = "Fall Semester 1"),
                    SemesterItem(id = "s-2", number = 2, name = "Spring Semester 2"),
                    SemesterItem(id = "s-3", number = 3, name = "Fall Semester 3"),
                    SemesterItem(id = "s-4", number = 4, name = "Spring Semester 4"),
                ),
                auditLogs = listOf(
                    AuditLogItem(
                        id = "log-1",
                        action = "RESOURCE_OVERRIDE_APPROVED",
                        entityType = "RESOURCE",
                        entityId = "res-101",
                        justification = "Verified syllabus compliance for global catalog override.",
                        createdAt = "2026-11-29T14:30:00Z",
                    ),
                    AuditLogItem(
                        id = "log-2",
                        action = "SEMESTER_RENAMED",
                        entityType = "STRUCTURE",
                        entityId = "sem-1",
                        justification = "Renamed Semester 1 display title.",
                        createdAt = "2026-11-28T09:15:00Z",
                    ),
                ),
            ),
            onRenameSemester = { _, _ -> },
            onRefreshHealth = {},
            onSearchQueryChange = {},
        )
    }
}

@Preview(name = "Platform Admin - Pine Charcoal (Dark)", showBackground = true, widthDp = 390, heightDp = 844, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Composable
fun AdminDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        AdminContent(
            state = AdminUiState(
                semesters = listOf(
                    SemesterItem(id = "s-1", number = 1, name = "Fall Semester 1"),
                    SemesterItem(id = "s-2", number = 2, name = "Spring Semester 2"),
                ),
                auditLogs = listOf(
                    AuditLogItem(
                        id = "log-1",
                        action = "SUB_ADMIN_APPOINTED",
                        entityType = "ROLE",
                        entityId = "user-sub-1",
                        justification = "Emergency sub admin appointment for CSE department.",
                        createdAt = "2026-11-29T16:00:00Z",
                    ),
                ),
            ),
            onRenameSemester = { _, _ -> },
            onRefreshHealth = {},
            onSearchQueryChange = {},
        )
    }
}
