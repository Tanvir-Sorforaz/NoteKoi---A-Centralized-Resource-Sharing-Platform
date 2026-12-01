package com.notekoi.feature.myspace

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.database.DownloadedFileDao
import com.notekoi.core.database.DownloadedFileEntity
import com.notekoi.core.model.DismissPromotionRequestBody
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.FolderItem
import com.notekoi.core.model.PromotionRequestItem
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.UserType
import com.notekoi.core.network.ApiErrorMapper
import com.notekoi.core.network.CreateFolderRequest
import com.notekoi.core.network.EditResourceRequest
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.ShareResourcesRequest
import com.notekoi.core.network.UpdateFolderRequest
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class MySpaceUiState(
    val uploads: List<ResourceListItem> = emptyList(),
    val folders: List<FolderItem> = emptyList(),
    val activeFolderId: String? = null,
    val selectedStatusFilter: String = "All", // "All", "APPROVED", "PENDING", "IN_REVIEW", "REJECTED"
    val isTeacher: Boolean = false,
    val teacherBulkMode: Boolean = false,
    val selectedUploadIds: Set<String> = emptySet(),
    val isBulkShareSheetOpen: Boolean = false,
    val isPromotionSheetOpen: Boolean = false,
    val pendingPromotionRequests: List<PromotionRequestItem> = emptyList(),
    val isFolderPickerOpen: Boolean = false,
    val movingResourceId: String? = null,
    val isNewFolderDialogOpen: Boolean = false,
    val editingFolder: FolderItem? = null,
    val deletingFolderId: String? = null,
    val availableSessions: List<EntityRef> = emptyList(),
    val isLoading: Boolean = false,
    val errorMessage: String? = null,
    val successMessage: String? = null,
)

@HiltViewModel
class MySpaceViewModel @Inject constructor(
    private val api: NoteKoiApi,
    private val downloadedFileDao: DownloadedFileDao,
    private val sessionManager: SessionManager,
) : ViewModel() {

    val savedOffline: StateFlow<List<DownloadedFileEntity>> = downloadedFileDao.observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val _uiState = MutableStateFlow(MySpaceUiState())
    val uiState: StateFlow<MySpaceUiState> = _uiState.asStateFlow()

    init {
        val session = sessionManager.state.value as? SessionState.Authenticated
        val user = session?.user
        val isTeacher = user?.type == UserType.TEACHER
        val sessions = buildList {
            user?.profile?.session?.let { add(it) }
            user?.roles?.forEach { r ->
                r.session?.let { if (it !in this) add(it) }
            }
            if (isEmpty()) {
                add(EntityRef("s1", "CSE 2023-24"))
                add(EntityRef("s2", "CSE 2022-23"))
                add(EntityRef("s3", "CSE 2021-22"))
            }
        }
        _uiState.update { it.copy(isTeacher = isTeacher, availableSessions = sessions) }
    }

    fun loadAll() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            val uploadsResult = runCatching { api.listMyResources().data }
            val folders = runCatching { api.listFolders().data }.getOrDefault(emptyList())

            if (_uiState.value.isTeacher) {
                loadPromotionRequests()
            }

            uploadsResult
                .onSuccess { uploads ->
                    _uiState.update { it.copy(isLoading = false, uploads = uploads, folders = folders, errorMessage = null) }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(isLoading = false, errorMessage = mapped.message) }
                }
        }
    }

    fun loadPromotionRequests() {
        viewModelScope.launch {
            runCatching { api.listPromotionRequests("PENDING").data }
                .onSuccess { reqs ->
                    _uiState.update { it.copy(pendingPromotionRequests = reqs) }
                }
        }
    }

    fun openPromotionSheet() {
        _uiState.update { it.copy(isPromotionSheetOpen = true) }
    }

    fun closePromotionSheet() {
        _uiState.update { it.copy(isPromotionSheetOpen = false) }
    }

    fun approvePromotionRequest(requestId: String) {
        viewModelScope.launch {
            runCatching { api.approvePromotionRequest(requestId) }
                .onSuccess {
                    loadAll()
                    _uiState.update {
                        it.copy(
                            successMessage = "Promotion request approved — resource is now Platform-wide!",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun dismissPromotionRequest(requestId: String, reason: String? = null) {
        viewModelScope.launch {
            runCatching { api.dismissPromotionRequest(requestId, DismissPromotionRequestBody(reason)) }
                .onSuccess {
                    loadPromotionRequests()
                    _uiState.update { it.copy(successMessage = "Promotion request dismissed") }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun setStatusFilter(status: String) {
        _uiState.update { it.copy(selectedStatusFilter = status) }
    }

    fun toggleTeacherBulkMode() {
        _uiState.update {
            val nextMode = !it.teacherBulkMode
            it.copy(
                teacherBulkMode = nextMode,
                selectedUploadIds = if (nextMode) it.selectedUploadIds else emptySet(),
            )
        }
    }

    fun toggleUploadSelection(id: String) {
        _uiState.update {
            val current = it.selectedUploadIds
            val updated = if (id in current) current - id else current + id
            it.copy(selectedUploadIds = updated)
        }
    }

    fun clearUploadSelection() {
        _uiState.update { it.copy(selectedUploadIds = emptySet()) }
    }

    fun openBulkShareSheet() {
        _uiState.update { it.copy(isBulkShareSheetOpen = true) }
    }

    fun closeBulkShareSheet() {
        _uiState.update { it.copy(isBulkShareSheetOpen = false) }
    }

    fun bulkShare(sessionIds: List<String>) {
        viewModelScope.launch {
            val resourceIds = _uiState.value.selectedUploadIds.toList()
            if (resourceIds.isEmpty() || sessionIds.isEmpty()) return@launch
            runCatching {
                api.bulkShareResources(
                    ShareResourcesRequest(resourceIds = resourceIds, sessionIds = sessionIds),
                )
            }
                .onSuccess {
                    loadAll()
                    _uiState.update {
                        it.copy(
                            isBulkShareSheetOpen = false,
                            teacherBulkMode = false,
                            selectedUploadIds = emptySet(),
                            successMessage = "Shared ${resourceIds.size} uploads to batches",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun openFolder(folderId: String?) {
        _uiState.update { it.copy(activeFolderId = folderId) }
    }

    fun openNewFolderDialog(open: Boolean) {
        _uiState.update { it.copy(isNewFolderDialogOpen = open) }
    }

    fun openEditFolder(folder: FolderItem?) {
        _uiState.update { it.copy(editingFolder = folder) }
    }

    fun openDeleteFolderDialog(folderId: String?) {
        _uiState.update { it.copy(deletingFolderId = folderId) }
    }

    fun createFolder(name: String, parentId: String? = null) {
        viewModelScope.launch {
            runCatching { api.createFolder(CreateFolderRequest(name = name.trim(), parentId = parentId)) }
                .onSuccess {
                    loadAll()
                    _uiState.update { it.copy(isNewFolderDialogOpen = false, successMessage = "Folder created") }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun updateFolder(folderId: String, name: String) {
        viewModelScope.launch {
            runCatching {
                api.updateFolder(folderId, UpdateFolderRequest(name = name.trim()))
            }
                .onSuccess {
                    loadAll()
                    _uiState.update { it.copy(editingFolder = null, successMessage = "Folder renamed") }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun deleteFolder(id: String) {
        viewModelScope.launch {
            runCatching { api.deleteFolder(id) }
                .onSuccess {
                    loadAll()
                    _uiState.update {
                        it.copy(
                            deletingFolderId = null,
                            activeFolderId = if (it.activeFolderId == id) null else it.activeFolderId,
                            successMessage = "Folder deleted",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun openMoveFolder(resourceId: String?) {
        _uiState.update {
            it.copy(
                movingResourceId = resourceId,
                isFolderPickerOpen = resourceId != null,
            )
        }
    }

    fun moveResourceToFolder(resourceId: String, folderId: String?) {
        viewModelScope.launch {
            runCatching {
                api.editResource(
                    resourceId,
                    EditResourceRequest(folderId = folderId ?: ""),
                )
            }
                .onSuccess {
                    loadAll()
                    _uiState.update {
                        it.copy(
                            isFolderPickerOpen = false,
                            movingResourceId = null,
                            successMessage = if (folderId != null) "Moved to folder" else "Unlinked from folder",
                        )
                    }
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun removeOffline(resourceId: String) {
        viewModelScope.launch {
            downloadedFileDao.deleteById(resourceId)
            _uiState.update { it.copy(successMessage = "Removed from Saved offline") }
        }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, successMessage = null) }
    }
}
