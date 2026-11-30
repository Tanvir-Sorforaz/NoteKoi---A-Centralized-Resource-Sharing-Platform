package com.notekoi.feature.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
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
    val isLoading: Boolean = false,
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
            _uiState.update { it.copy(isLoading = false, semesters = semesters, auditLogs = logs) }
        }
    }

    fun renameSemester(id: String, name: String) {
        viewModelScope.launch {
            runCatching { api.renameSemester(id, RenameSemesterRequest(name.trim())) }
                .onSuccess { load() }
        }
    }
}

@Composable
fun AdminScreen(
    viewModel: AdminViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var selectedTab by remember { mutableIntStateOf(0) }
    var renameTarget by remember { mutableStateOf<SemesterItem?>(null) }

    LaunchedEffect(Unit) {
        viewModel.load()
    }

    renameTarget?.let { sem ->
        var nextName by remember { mutableStateOf(sem.name) }
        AlertDialog(
            onDismissRequest = { renameTarget = null },
            title = { Text("Rename Semester ${sem.number}") },
            text = {
                OutlinedTextField(
                    value = nextName,
                    onValueChange = { nextName = it },
                    label = { Text("Semester name") },
                    singleLine = true,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.renameSemester(sem.id, nextName)
                        renameTarget = null
                    },
                    enabled = nextName.isNotBlank(),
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

    Column(modifier = Modifier.fillMaxSize()) {
        TabRow(selectedTabIndex = selectedTab) {
            Tab(selected = selectedTab == 0, onClick = { selectedTab = 0 }, text = { Text("Structure") })
            Tab(selected = selectedTab == 1, onClick = { selectedTab = 1 }, text = { Text("Audit Logs") })
        }

        if (state.isLoading) {
            NoteKoiLoadingState("Loading admin console...")
            return@Column
        }

        when (selectedTab) {
            0 -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Web Console Companion", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "Heavy bulk institutional CRUD (colleges, departments, sessions, catalog) is managed in the Next.js Web Console. Fixed global Semesters can be renamed below.",
                                style = MaterialTheme.typography.bodyMedium,
                            )
                        }
                    }
                }
                items(state.semesters, key = { it.id }) { sem ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text("${sem.number}. ${sem.name}", style = MaterialTheme.typography.titleMedium)
                            TextButton(
                                onClick = { renameTarget = sem },
                                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                            ) {
                                Text("Rename")
                            }
                        }
                    }
                }
            }

            else -> {
                if (state.auditLogs.isEmpty()) {
                    NoteKoiEmptyState("No audit logs", "Administrative actions will appear here.", Icons.Outlined.AdminPanelSettings)
                } else {
                    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(state.auditLogs, key = { it.id }) { log ->
                            Card(modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text(log.action, style = MaterialTheme.typography.titleSmall)
                                    Text("${log.entityType} • ${log.entityId}", style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
