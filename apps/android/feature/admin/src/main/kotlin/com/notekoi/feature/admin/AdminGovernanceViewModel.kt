package com.notekoi.feature.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.network.AdminDeleteResourceRequest
import com.notekoi.core.network.AdminUpdateResourceRequest
import com.notekoi.core.network.ApiErrorMapper
import com.notekoi.core.network.AppointSubAdminRequest
import com.notekoi.core.network.AuditLogItem
import com.notekoi.core.network.CollegeAdminItem
import com.notekoi.core.network.DepartmentAdminItem
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.ReasonRequest
import com.notekoi.core.network.RoleAssignmentItem
import com.notekoi.core.network.TeacherDirectoryItem
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class AppointSubAdminSheetState(
    val isOpen: Boolean = false,
    val selectedCollege: EntityRef? = null,
    val selectedTeacher: TeacherDirectoryItem? = null,
    val emergency: Boolean = false,
    val expiresAt: String = "",
    val reason: String = "",
    val teachers: List<TeacherDirectoryItem> = emptyList(),
    val teacherSearchQuery: String = "",
    val isTeachersLoading: Boolean = false,
    val isSubmitting: Boolean = false,
    val inlineError: String? = null,
)

data class AdminGovernanceUiState(
    val snackbarMessage: String? = null,
    val isMutating: Boolean = false,
    val activeColleges: List<CollegeAdminItem> = emptyList(),
    val activeDepartments: List<DepartmentAdminItem> = emptyList(),

    // 8. ADMIN_SUBADMINS
    val subAdminCollegeFilter: EntityRef? = null,
    val allSubAdmins: List<RoleAssignmentItem> = emptyList(),
    val subAdminsVisibleCount: Int = 20,
    val isSubAdminsLoading: Boolean = false,
    val isSubAdminsRefreshing: Boolean = false,
    val subAdminsError: String? = null,
    val appointSheet: AppointSubAdminSheetState = AppointSubAdminSheetState(),

    // 9. ADMIN_OVERRIDES
    val resourceSearch: String = "",
    val resourceCollegeFilter: EntityRef? = null,
    val resourceDeptFilter: EntityRef? = null,
    val resourceAudienceFilter: String = "ALL", // ALL | PLATFORM | COLLEGE | PERMITTED | PRIVATE
    val resourceStateFilter: String = "ALL", // ALL | APPROVED | PENDING | IN_REVIEW | REJECTED
    val resources: List<ResourceListItem> = emptyList(),
    val resourcesPage: Int = 1,
    val resourcesTotal: Int = 0,
    val resourcesHasMore: Boolean = false,
    val isResourcesLoading: Boolean = false,
    val isResourcesRefreshing: Boolean = false,
    val isResourcesLoadingMore: Boolean = false,
    val resourcesError: String? = null,
    val resourcesPaginationError: String? = null,
    val overrideInlineError: String? = null,

    // 10. ADMIN_AUDIT_LOGS
    val auditSearch: String = "",
    val auditTargetTypeFilter: String = "ALL", // ALL | USER_ROLE | RESOURCE | USER
    val auditLogs: List<AuditLogItem> = emptyList(),
    val auditPage: Int = 1,
    val auditTotal: Int = 0,
    val auditHasMore: Boolean = false,
    val isAuditLoading: Boolean = false,
    val isAuditRefreshing: Boolean = false,
    val isAuditLoadingMore: Boolean = false,
    val auditError: String? = null,
    val auditPaginationError: String? = null,
) {
    val visibleSubAdmins: List<RoleAssignmentItem>
        get() = allSubAdmins.take(subAdminsVisibleCount)
    val subAdminsHasMore: Boolean
        get() = subAdminsVisibleCount < allSubAdmins.size

    val filteredResources: List<ResourceListItem>
        get() = resources.filter { item ->
            val matchesAudience = resourceAudienceFilter == "ALL" || item.audience.name == resourceAudienceFilter
            val matchesState = resourceStateFilter == "ALL" || item.state.name == resourceStateFilter
            matchesAudience && matchesState
        }
}

@HiltViewModel
class AdminGovernanceViewModel @Inject constructor(
    private val api: NoteKoiApi,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AdminGovernanceUiState())
    val uiState: StateFlow<AdminGovernanceUiState> = _uiState.asStateFlow()

    private val _mutationEvents = MutableSharedFlow<Unit>(extraBufferCapacity = 4)
    val mutationEvents: SharedFlow<Unit> = _mutationEvents.asSharedFlow()

    private val loadedDestinations = mutableSetOf<AdminDestination>()
    private var teacherSearchJob: Job? = null
    private var resourceSearchJob: Job? = null
    private var auditSearchJob: Job? = null

    fun ensureLoaded(destination: AdminDestination) {
        if (destination in loadedDestinations) return
        loadedDestinations.add(destination)
        when (destination) {
            AdminDestination.ADMIN_SUBADMINS -> {
                ensureLookupsLoaded()
                loadSubAdmins()
            }
            AdminDestination.ADMIN_OVERRIDES -> {
                ensureLookupsLoaded()
                loadResources(reset = true)
            }
            AdminDestination.ADMIN_AUDIT_LOGS -> loadAuditLogs(reset = true)
            else -> Unit
        }
    }

    fun clearSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    fun clearOverrideInlineError() {
        _uiState.update { it.copy(overrideInlineError = null) }
    }

    private fun ensureLookupsLoaded() {
        if (_uiState.value.activeColleges.isNotEmpty() && _uiState.value.activeDepartments.isNotEmpty()) return
        viewModelScope.launch {
            coroutineScope {
                val colDef = async { runCatching { api.listAdminColleges(status = "active").data }.getOrDefault(emptyList()) }
                val deptDef = async { runCatching { api.listAdminDepartments(status = "active").data }.getOrDefault(emptyList()) }
                _uiState.update {
                    it.copy(
                        activeColleges = colDef.await().ifEmpty { it.activeColleges },
                        activeDepartments = deptDef.await().ifEmpty { it.activeDepartments },
                    )
                }
            }
        }
    }

    // =========================================================================
    // 8. ADMIN_SUBADMINS
    // =========================================================================
    fun setSubAdminCollegeFilter(college: EntityRef?) {
        _uiState.update { it.copy(subAdminCollegeFilter = college) }
        loadSubAdmins()
    }

    fun loadSubAdmins(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubAdminsLoading = !refreshing && it.allSubAdmins.isEmpty(),
                    isSubAdminsRefreshing = refreshing,
                    subAdminsError = null,
                )
            }
            val collegeId = _uiState.value.subAdminCollegeFilter?.id
            runCatching { api.listRoles(role = "SUB_ADMIN", collegeId = collegeId, limit = 100).data }
                .onSuccess { list ->
                    _uiState.update {
                        it.copy(
                            allSubAdmins = list,
                            subAdminsVisibleCount = 20,
                            isSubAdminsLoading = false,
                            isSubAdminsRefreshing = false,
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isSubAdminsLoading = false,
                            isSubAdminsRefreshing = false,
                            subAdminsError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun loadMoreSubAdmins() {
        val s = _uiState.value
        if (!s.subAdminsHasMore) return
        _uiState.update { it.copy(subAdminsVisibleCount = it.subAdminsVisibleCount + 20) }
    }

    fun revokeSubAdmin(roleId: String, reason: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.revokeRole(roleId, ReasonRequest(reason.trim())) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Sub Admin revoked") }
                    loadSubAdmins(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun openAppointSubAdminSheet() {
        ensureLookupsLoaded()
        val initialCollege = _uiState.value.subAdminCollegeFilter
        _uiState.update {
            it.copy(
                appointSheet = AppointSubAdminSheetState(
                    isOpen = true,
                    selectedCollege = initialCollege,
                ),
            )
        }
        if (initialCollege != null) {
            loadTeachersForCollege(initialCollege.id, "")
        }
    }

    fun dismissAppointSubAdminSheet() {
        _uiState.update { it.copy(appointSheet = AppointSubAdminSheetState()) }
    }

    fun selectAppointCollege(college: EntityRef) {
        _uiState.update {
            it.copy(
                appointSheet = it.appointSheet.copy(
                    selectedCollege = college,
                    selectedTeacher = null,
                    teachers = emptyList(),
                    teacherSearchQuery = "",
                    inlineError = null,
                ),
            )
        }
        loadTeachersForCollege(college.id, "")
    }

    fun onAppointTeacherSearchChange(query: String) {
        val collegeId = _uiState.value.appointSheet.selectedCollege?.id ?: return
        _uiState.update {
            it.copy(appointSheet = it.appointSheet.copy(teacherSearchQuery = query))
        }
        teacherSearchJob?.cancel()
        teacherSearchJob = viewModelScope.launch {
            delay(300)
            loadTeachersForCollege(collegeId, query)
        }
    }

    private fun loadTeachersForCollege(collegeId: String, query: String) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(appointSheet = it.appointSheet.copy(isTeachersLoading = true, inlineError = null))
            }
            val cleanQ = query.trim().takeIf { it.isNotEmpty() }
            runCatching {
                api.listCollegeTeachers(collegeId = collegeId, q = cleanQ, limit = 100).data
            }
                .onSuccess { list ->
                    _uiState.update {
                        it.copy(
                            appointSheet = it.appointSheet.copy(
                                teachers = list,
                                isTeachersLoading = false,
                            ),
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            appointSheet = it.appointSheet.copy(
                                isTeachersLoading = false,
                                inlineError = ApiErrorMapper.fromThrowable(err).message,
                            ),
                        )
                    }
                }
        }
    }

    fun selectAppointTeacher(teacher: TeacherDirectoryItem) {
        _uiState.update {
            it.copy(appointSheet = it.appointSheet.copy(selectedTeacher = teacher, inlineError = null))
        }
    }

    fun setAppointEmergency(emergency: Boolean) {
        _uiState.update {
            it.copy(appointSheet = it.appointSheet.copy(emergency = emergency, inlineError = null))
        }
    }

    fun setAppointExpiresAt(expiresAt: String) {
        _uiState.update {
            it.copy(appointSheet = it.appointSheet.copy(expiresAt = expiresAt, inlineError = null))
        }
    }

    fun setAppointReason(reason: String) {
        _uiState.update {
            it.copy(appointSheet = it.appointSheet.copy(reason = reason, inlineError = null))
        }
    }

    fun submitAppointSubAdmin() {
        val sheet = _uiState.value.appointSheet
        val college = sheet.selectedCollege
        val teacher = sheet.selectedTeacher
        if (college == null || teacher == null) {
            _uiState.update {
                it.copy(appointSheet = it.appointSheet.copy(inlineError = "Select a college and an active teacher"))
            }
            return
        }

        val validationErr = validateEmergencySubAdmin(
            emergency = sheet.emergency,
            reason = sheet.reason,
            expiresAt = sheet.expiresAt,
        )
        if (validationErr != null) {
            _uiState.update { it.copy(appointSheet = it.appointSheet.copy(inlineError = validationErr)) }
            return
        }

        val cleanExpiry = sheet.expiresAt.trim().takeIf { it.isNotEmpty() }?.let { "${it}T23:59:59.000Z" }
        val cleanReason = sheet.reason.trim().takeIf { it.isNotEmpty() }

        viewModelScope.launch {
            _uiState.update {
                it.copy(appointSheet = it.appointSheet.copy(isSubmitting = true, inlineError = null))
            }
            runCatching {
                api.appointSubAdmin(
                    AppointSubAdminRequest(
                        userId = teacher.userId,
                        collegeId = college.id,
                        emergency = sheet.emergency,
                        expiresAt = cleanExpiry,
                        reason = cleanReason,
                    ),
                )
            }
                .onSuccess {
                    _uiState.update {
                        it.copy(
                            appointSheet = AppointSubAdminSheetState(),
                            snackbarMessage = if (sheet.emergency) {
                                "Emergency Sub Admin appointed for ${college.name}"
                            } else {
                                "Sub Admin appointed for ${college.name}"
                            },
                        )
                    }
                    loadSubAdmins(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    val friendly = if (mapped.httpCode == 409 && mapped.code == "SUB_ADMIN_EXISTS") {
                        "${mapped.message} You can either revoke the current Sub Admin from the list or toggle Emergency (Force Replace) above."
                    } else {
                        mapped.message
                    }
                    _uiState.update {
                        it.copy(
                            appointSheet = it.appointSheet.copy(
                                isSubmitting = false,
                                inlineError = friendly,
                            ),
                        )
                    }
                }
        }
    }

    // =========================================================================
    // 9. ADMIN_OVERRIDES
    // =========================================================================
    fun onResourceSearchChange(query: String) {
        _uiState.update { it.copy(resourceSearch = query) }
        resourceSearchJob?.cancel()
        resourceSearchJob = viewModelScope.launch {
            delay(300)
            loadResources(reset = true)
        }
    }

    fun setResourceCollegeFilter(college: EntityRef?) {
        _uiState.update { it.copy(resourceCollegeFilter = college) }
        loadResources(reset = true)
    }

    fun setResourceDepartmentFilter(dept: EntityRef?) {
        _uiState.update { it.copy(resourceDeptFilter = dept) }
        loadResources(reset = true)
    }

    fun setResourceAudienceFilter(audience: String) {
        _uiState.update { it.copy(resourceAudienceFilter = audience) }
    }

    fun setResourceStateFilter(state: String) {
        _uiState.update { it.copy(resourceStateFilter = state) }
    }

    fun loadResources(reset: Boolean, refreshing: Boolean = false) {
        val s = _uiState.value
        if (!reset && (s.isResourcesLoadingMore || !s.resourcesHasMore)) return
        val nextPage = if (reset) 1 else s.resourcesPage + 1

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isResourcesLoading = reset && !refreshing && it.resources.isEmpty(),
                    isResourcesRefreshing = refreshing,
                    isResourcesLoadingMore = !reset,
                    resourcesError = if (reset) null else it.resourcesError,
                    resourcesPaginationError = null,
                )
            }
            val cleanKeyword = s.resourceSearch.trim().takeIf { it.isNotEmpty() }
            runCatching {
                api.listResources(
                    keyword = cleanKeyword,
                    collegeId = s.resourceCollegeFilter?.id,
                    departmentId = s.resourceDeptFilter?.id,
                    page = nextPage,
                    pageSize = 20,
                )
            }
                .onSuccess { env ->
                    val merged = if (reset) env.data else _uiState.value.resources + env.data
                    val total = env.meta?.total ?: merged.size
                    val totalPages = env.meta?.totalPages ?: if (env.data.size < 20) nextPage else nextPage + 1
                    _uiState.update {
                        it.copy(
                            resources = merged.distinctBy { r -> r.id },
                            resourcesPage = nextPage,
                            resourcesTotal = total,
                            resourcesHasMore = nextPage < totalPages && env.data.isNotEmpty(),
                            isResourcesLoading = false,
                            isResourcesRefreshing = false,
                            isResourcesLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isResourcesLoading = false,
                            isResourcesRefreshing = false,
                            isResourcesLoadingMore = false,
                            resourcesError = if (reset) msg else it.resourcesError,
                            resourcesPaginationError = if (!reset) msg else null,
                        )
                    }
                }
        }
    }

    fun overrideResource(
        item: ResourceListItem,
        justification: String,
        newTitle: String,
        newDescription: String?,
        newTags: List<String>,
        newResourceType: String,
        newAudience: String,
        newState: String,
        onSuccess: () -> Unit = {},
    ) {
        val validationErr = validateAdminOverride(
            justification = justification,
            originalTitle = item.title,
            newTitle = newTitle,
            originalDescription = item.description,
            newDescription = newDescription,
            originalTags = item.tags,
            newTags = newTags,
            originalResourceType = item.resourceType,
            newResourceType = newResourceType,
            originalAudience = item.audience.name,
            newAudience = newAudience,
            originalState = item.state.name,
            newState = newState,
        )
        if (validationErr != null) {
            _uiState.update { it.copy(overrideInlineError = validationErr) }
            return
        }

        val trimmedTitle = newTitle.trim()
        val trimmedDesc = newDescription?.trim()
        val cleanTags = newTags.map { it.trim() }.filter { it.isNotEmpty() }

        val request = AdminUpdateResourceRequest(
            justification = justification.trim(),
            title = trimmedTitle.takeIf { it != item.title.trim() },
            description = trimmedDesc.takeIf { (it ?: "") != item.description?.trim().orEmpty() },
            tags = cleanTags.takeIf { it != item.tags },
            resourceType = newResourceType.takeIf { it != item.resourceType },
            audience = newAudience.takeIf { it != item.audience.name },
            state = newState.takeIf { it != item.state.name },
        )

        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true, overrideInlineError = null) }
            runCatching { api.overrideResource(item.id, request) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Resource overridden & logged") }
                    loadResources(reset = true, refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update { it.copy(isMutating = false, overrideInlineError = msg) }
                }
        }
    }

    fun forceDeleteResource(resourceId: String, justification: String, onSuccess: () -> Unit = {}) {
        val trimmed = justification.trim()
        if (trimmed.length < 10) {
            _uiState.update { it.copy(snackbarMessage = "Justification must be at least 10 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.forceDeleteResource(resourceId, AdminDeleteResourceRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Resource soft-deleted & audit logged") }
                    loadResources(reset = true, refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    // =========================================================================
    // 10. ADMIN_AUDIT_LOGS
    // =========================================================================
    fun onAuditSearchChange(query: String) {
        _uiState.update { it.copy(auditSearch = query) }
        auditSearchJob?.cancel()
        auditSearchJob = viewModelScope.launch {
            delay(300)
            loadAuditLogs(reset = true)
        }
    }

    fun setAuditTargetTypeFilter(targetType: String) {
        if (_uiState.value.auditTargetTypeFilter == targetType) return
        _uiState.update { it.copy(auditTargetTypeFilter = targetType) }
        loadAuditLogs(reset = true)
    }

    fun loadAuditLogs(reset: Boolean, refreshing: Boolean = false) {
        val s = _uiState.value
        if (!reset && (s.isAuditLoadingMore || !s.auditHasMore)) return
        val nextPage = if (reset) 1 else s.auditPage + 1

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isAuditLoading = reset && !refreshing && it.auditLogs.isEmpty(),
                    isAuditRefreshing = refreshing,
                    isAuditLoadingMore = !reset,
                    auditError = if (reset) null else it.auditError,
                    auditPaginationError = null,
                )
            }
            val cleanAction = s.auditSearch.trim().takeIf { it.isNotEmpty() }
            val cleanTargetType = s.auditTargetTypeFilter.takeIf { it != "ALL" }
            runCatching {
                api.listAuditLogs(
                    action = cleanAction,
                    targetType = cleanTargetType,
                    page = nextPage,
                    pageSize = 20,
                )
            }
                .onSuccess { env ->
                    val merged = if (reset) env.data else _uiState.value.auditLogs + env.data
                    val total = env.meta?.total ?: merged.size
                    val totalPages = env.meta?.totalPages ?: if (env.data.size < 20) nextPage else nextPage + 1
                    _uiState.update {
                        it.copy(
                            auditLogs = merged.distinctBy { log -> log.id },
                            auditPage = nextPage,
                            auditTotal = total,
                            auditHasMore = nextPage < totalPages && env.data.isNotEmpty(),
                            isAuditLoading = false,
                            isAuditRefreshing = false,
                            isAuditLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isAuditLoading = false,
                            isAuditRefreshing = false,
                            isAuditLoadingMore = false,
                            auditError = if (reset) msg else it.auditError,
                            auditPaginationError = if (!reset) msg else null,
                        )
                    }
                }
        }
    }
}
