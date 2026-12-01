package com.notekoi.feature.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.SemesterCourseItem
import com.notekoi.core.network.AddCatalogCourseRequest
import com.notekoi.core.network.AdoptDepartmentRequest
import com.notekoi.core.network.ApiErrorMapper
import com.notekoi.core.network.CollegeAdminItem
import com.notekoi.core.network.CollegeDepartmentLink
import com.notekoi.core.network.CourseAdminItem
import com.notekoi.core.network.CreateCollegeRequest
import com.notekoi.core.network.CreateCourseRequest
import com.notekoi.core.network.CreateDepartmentRequest
import com.notekoi.core.network.CreateSessionRequest
import com.notekoi.core.network.DepartmentAdminItem
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.RenameCatalogCourseRequest
import com.notekoi.core.network.RenameSemesterRequest
import com.notekoi.core.network.SemesterItem
import com.notekoi.core.network.SessionAdminItem
import com.notekoi.core.network.UpdateCollegeRequest
import com.notekoi.core.network.UpdateDepartmentRequest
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
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import javax.inject.Inject

data class ManageCollegeDepartmentsState(
    val college: CollegeAdminItem? = null,
    val adoptedDepartments: List<CollegeDepartmentLink> = emptyList(),
    val availableDepartments: List<DepartmentAdminItem> = emptyList(),
    val studentCount: Int = 0,
    val teacherCount: Int = 0,
    val isLoading: Boolean = false,
    val isMutating: Boolean = false,
    val error: String? = null,
)

data class AdminStructureUiState(
    val snackbarMessage: String? = null,
    val isMutating: Boolean = false,

    // Shared lookup lists for pickers
    val allActiveDepartments: List<DepartmentAdminItem> = emptyList(),

    // 1. ADMIN_HEALTH
    val databaseStatus: String = "ok",
    val redisStatus: String = "ok",
    val uptimeSeconds: Long = 0,
    val isHealthOk: Boolean = true,
    val isHealthLoading: Boolean = false,
    val isHealthRefreshing: Boolean = false,
    val healthError: String? = null,
    val summaryCollegesCount: Int = 0,
    val summaryDepartmentsCount: Int = 0,
    val summarySessionsCount: Int = 0,
    val summaryAuditLogsCount: Int = 0,

    // 2. ADMIN_COLLEGES
    val collegeSearch: String = "",
    val collegeStatusFilter: String = "active",
    val allColleges: List<CollegeAdminItem> = emptyList(),
    val collegesVisibleCount: Int = 20,
    val isCollegesLoading: Boolean = false,
    val isCollegesRefreshing: Boolean = false,
    val isCollegesLoadingMore: Boolean = false,
    val collegesError: String? = null,
    val collegeDeptSheet: ManageCollegeDepartmentsState = ManageCollegeDepartmentsState(),

    // 3. ADMIN_DEPARTMENTS
    val departmentSearch: String = "",
    val departmentStatusFilter: String = "active",
    val allDepartments: List<DepartmentAdminItem> = emptyList(),
    val departmentsVisibleCount: Int = 20,
    val isDepartmentsLoading: Boolean = false,
    val isDepartmentsRefreshing: Boolean = false,
    val isDepartmentsLoadingMore: Boolean = false,
    val departmentsError: String? = null,

    // 4. ADMIN_SESSIONS
    val sessionSearch: String = "",
    val sessionStatusFilter: String = "active",
    val sessionDeptFilter: EntityRef? = null,
    val sessions: List<SessionAdminItem> = emptyList(),
    val sessionsPage: Int = 1,
    val sessionsTotal: Int = 0,
    val sessionsHasMore: Boolean = false,
    val isSessionsLoading: Boolean = false,
    val isSessionsRefreshing: Boolean = false,
    val isSessionsLoadingMore: Boolean = false,
    val sessionsError: String? = null,
    val sessionsPaginationError: String? = null,

    // 5. ADMIN_COURSES
    val courseSearch: String = "",
    val courseStatusFilter: String = "active",
    val courseDeptFilter: EntityRef? = null,
    val courseSemesterFilter: Int? = null,
    val allCourses: List<CourseAdminItem> = emptyList(),
    val coursesVisibleCount: Int = 20,
    val isCoursesLoading: Boolean = false,
    val isCoursesRefreshing: Boolean = false,
    val isCoursesLoadingMore: Boolean = false,
    val coursesError: String? = null,

    // 6. ADMIN_SEMESTERS
    val semesters: List<SemesterItem> = emptyList(),
    val isSemestersLoading: Boolean = false,
    val isSemestersRefreshing: Boolean = false,
    val semestersError: String? = null,

    // 7. ADMIN_CATALOG
    val selectedCatalogSemester: SemesterItem? = null,
    val selectedCatalogDepartment: EntityRef? = null,
    val catalogEntries: List<SemesterCourseItem> = emptyList(),
    val catalogDepartmentCourses: List<CourseAdminItem> = emptyList(),
    val isCatalogLoading: Boolean = false,
    val isCatalogRefreshing: Boolean = false,
    val catalogError: String? = null,
) {
    val visibleColleges: List<CollegeAdminItem>
        get() = allColleges.take(collegesVisibleCount)
    val collegesHasMore: Boolean
        get() = collegesVisibleCount < allColleges.size

    val visibleDepartments: List<DepartmentAdminItem>
        get() = allDepartments.take(departmentsVisibleCount)
    val departmentsHasMore: Boolean
        get() = departmentsVisibleCount < allDepartments.size

    val visibleCourses: List<CourseAdminItem>
        get() = allCourses.take(coursesVisibleCount)
    val coursesHasMore: Boolean
        get() = coursesVisibleCount < allCourses.size
}

@HiltViewModel
class AdminStructureViewModel @Inject constructor(
    private val api: NoteKoiApi,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AdminStructureUiState())
    val uiState: StateFlow<AdminStructureUiState> = _uiState.asStateFlow()

    private val _mutationEvents = MutableSharedFlow<Unit>(extraBufferCapacity = 4)
    val mutationEvents: SharedFlow<Unit> = _mutationEvents.asSharedFlow()

    private val loadedDestinations = mutableSetOf<AdminDestination>()
    private var collegeSearchJob: Job? = null
    private var departmentSearchJob: Job? = null
    private var sessionSearchJob: Job? = null
    private var courseSearchJob: Job? = null

    fun ensureLoaded(destination: AdminDestination) {
        if (destination in loadedDestinations) return
        loadedDestinations.add(destination)
        when (destination) {
            AdminDestination.ADMIN_HEALTH -> loadHealth()
            AdminDestination.ADMIN_COLLEGES -> loadColleges()
            AdminDestination.ADMIN_DEPARTMENTS -> loadDepartments()
            AdminDestination.ADMIN_SESSIONS -> {
                ensureActiveDepartmentsLoaded()
                loadSessions(reset = true)
            }
            AdminDestination.ADMIN_COURSES -> {
                ensureActiveDepartmentsLoaded()
                loadCourses()
            }
            AdminDestination.ADMIN_SEMESTERS -> loadSemesters()
            AdminDestination.ADMIN_CATALOG -> loadCatalogLookups()
            else -> Unit
        }
    }

    fun clearSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    private fun ensureActiveDepartmentsLoaded() {
        if (_uiState.value.allActiveDepartments.isNotEmpty()) return
        viewModelScope.launch {
            runCatching { api.listAdminDepartments(status = "active").data }
                .onSuccess { list -> _uiState.update { it.copy(allActiveDepartments = list) } }
        }
    }

    // =========================================================================
    // 1. ADMIN_HEALTH
    // =========================================================================
    fun loadHealth(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isHealthLoading = !refreshing && it.uptimeSeconds == 0L,
                    isHealthRefreshing = refreshing,
                    healthError = null,
                )
            }
            coroutineScope {
                val healthDef = async { runCatching { api.getHealth().data } }
                val collegesDef = async { runCatching { api.listAdminColleges(status = "all") } }
                val deptsDef = async { runCatching { api.listAdminDepartments(status = "all") } }
                val sessionsDef = async { runCatching { api.listAdminSessions(status = "all", page = 1, pageSize = 1) } }
                val logsDef = async { runCatching { api.listAuditLogs(page = 1, pageSize = 1) } }

                val healthRes = healthDef.await()
                val collegesEnv = collegesDef.await().getOrNull()
                val deptsEnv = deptsDef.await().getOrNull()
                val sessionsEnv = sessionsDef.await().getOrNull()
                val logsEnv = logsDef.await().getOrNull()

                healthRes
                    .onSuccess { h ->
                        _uiState.update {
                            it.copy(
                                databaseStatus = h.database,
                                redisStatus = h.redis,
                                uptimeSeconds = h.uptimeSeconds,
                                isHealthOk = h.database.equals("ok", ignoreCase = true) && h.redis.equals("ok", ignoreCase = true),
                                isHealthLoading = false,
                                isHealthRefreshing = false,
                                summaryCollegesCount = collegesEnv?.meta?.total ?: collegesEnv?.data?.size ?: it.summaryCollegesCount,
                                summaryDepartmentsCount = deptsEnv?.meta?.total ?: deptsEnv?.data?.size ?: it.summaryDepartmentsCount,
                                summarySessionsCount = sessionsEnv?.meta?.total ?: sessionsEnv?.data?.size ?: it.summarySessionsCount,
                                summaryAuditLogsCount = logsEnv?.meta?.total ?: logsEnv?.data?.size ?: it.summaryAuditLogsCount,
                            )
                        }
                    }
                    .onFailure { err ->
                        val mapped = ApiErrorMapper.fromThrowable(err)
                        val isDegraded = mapped.code == "DEPENDENCY_UNAVAILABLE"
                        _uiState.update {
                            it.copy(
                                isHealthOk = false,
                                databaseStatus = if (isDegraded) "degraded" else "down",
                                redisStatus = if (isDegraded) "degraded" else "down",
                                isHealthLoading = false,
                                isHealthRefreshing = false,
                                healthError = if (isDegraded) "One or more backend dependencies are unavailable" else mapped.message,
                                summaryCollegesCount = collegesEnv?.meta?.total ?: collegesEnv?.data?.size ?: it.summaryCollegesCount,
                                summaryDepartmentsCount = deptsEnv?.meta?.total ?: deptsEnv?.data?.size ?: it.summaryDepartmentsCount,
                                summarySessionsCount = sessionsEnv?.meta?.total ?: sessionsEnv?.data?.size ?: it.summarySessionsCount,
                                summaryAuditLogsCount = logsEnv?.meta?.total ?: logsEnv?.data?.size ?: it.summaryAuditLogsCount,
                            )
                        }
                    }
            }
        }
    }

    // =========================================================================
    // 2. ADMIN_COLLEGES + DEPARTMENT ADOPTION
    // =========================================================================
    fun onCollegeSearchChange(query: String) {
        _uiState.update { it.copy(collegeSearch = query) }
        collegeSearchJob?.cancel()
        collegeSearchJob = viewModelScope.launch {
            delay(300)
            loadColleges()
        }
    }

    fun setCollegeStatusFilter(status: String) {
        if (_uiState.value.collegeStatusFilter == status) return
        _uiState.update { it.copy(collegeStatusFilter = status) }
        loadColleges()
    }

    fun loadColleges(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCollegesLoading = !refreshing && it.allColleges.isEmpty(),
                    isCollegesRefreshing = refreshing,
                    collegesError = null,
                )
            }
            val s = _uiState.value
            val query = s.collegeSearch.trim().takeIf { it.isNotEmpty() }
            runCatching { api.listAdminColleges(status = s.collegeStatusFilter, search = query).data }
                .onSuccess { list ->
                    _uiState.update {
                        it.copy(
                            allColleges = list,
                            collegesVisibleCount = 20,
                            isCollegesLoading = false,
                            isCollegesRefreshing = false,
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isCollegesLoading = false,
                            isCollegesRefreshing = false,
                            collegesError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun loadMoreColleges() {
        val s = _uiState.value
        if (!s.collegesHasMore || s.isCollegesLoadingMore) return
        _uiState.update { it.copy(collegesVisibleCount = it.collegesVisibleCount + 20) }
    }

    fun createCollege(name: String, onSuccess: () -> Unit = {}) {
        val trimmed = name.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "College name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.createCollege(CreateCollegeRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "College created") }
                    loadColleges(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun updateCollege(id: String, name: String, isActive: Boolean, onSuccess: () -> Unit = {}) {
        val trimmed = name.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "College name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.updateCollege(id, UpdateCollegeRequest(name = trimmed, isActive = isActive)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "College updated") }
                    loadColleges(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun deleteCollege(id: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.deleteCollege(id) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "College deactivated") }
                    loadColleges(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun openManageCollegeDepartments(college: CollegeAdminItem) {
        _uiState.update {
            it.copy(
                collegeDeptSheet = ManageCollegeDepartmentsState(
                    college = college,
                    isLoading = true,
                ),
            )
        }
        refreshCollegeDepartmentsSheet(college.id)
    }

    fun dismissManageCollegeDepartments() {
        _uiState.update { it.copy(collegeDeptSheet = ManageCollegeDepartmentsState()) }
    }

    private fun refreshCollegeDepartmentsSheet(collegeId: String) {
        viewModelScope.launch {
            coroutineScope {
                val detailDef = async { runCatching { api.getCollegeDetail(collegeId).data } }
                val allDeptsDef = async { runCatching { api.listAdminDepartments(status = "active").data } }

                val detailRes = detailDef.await()
                val allDepts = allDeptsDef.await().getOrDefault(_uiState.value.allActiveDepartments)

                detailRes
                    .onSuccess { detail ->
                        val adoptedIds = detail.departments.map { it.id }.toSet()
                        val available = allDepts.filter { it.isActive && it.id !in adoptedIds }
                        _uiState.update {
                            it.copy(
                                allActiveDepartments = allDepts,
                                collegeDeptSheet = it.collegeDeptSheet.copy(
                                    college = detail.college,
                                    adoptedDepartments = detail.departments,
                                    availableDepartments = available,
                                    studentCount = detail.counts.students,
                                    teacherCount = detail.counts.teachers,
                                    isLoading = false,
                                    isMutating = false,
                                    error = null,
                                ),
                            )
                        }
                    }
                    .onFailure { err ->
                        _uiState.update {
                            it.copy(
                                collegeDeptSheet = it.collegeDeptSheet.copy(
                                    isLoading = false,
                                    isMutating = false,
                                    error = ApiErrorMapper.fromThrowable(err).message,
                                ),
                            )
                        }
                    }
            }
        }
    }

    fun adoptDepartment(collegeId: String, departmentId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(collegeDeptSheet = it.collegeDeptSheet.copy(isMutating = true, error = null)) }
            runCatching { api.adoptDepartment(collegeId, AdoptDepartmentRequest(departmentId)) }
                .onSuccess {
                    _uiState.update { it.copy(snackbarMessage = "Department adopted") }
                    refreshCollegeDepartmentsSheet(collegeId)
                    loadColleges(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            collegeDeptSheet = it.collegeDeptSheet.copy(isMutating = false, error = msg),
                        )
                    }
                }
        }
    }

    fun removeCollegeDepartment(collegeId: String, departmentId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(collegeDeptSheet = it.collegeDeptSheet.copy(isMutating = true, error = null)) }
            runCatching { api.removeCollegeDepartment(collegeId, departmentId) }
                .onSuccess {
                    _uiState.update { it.copy(snackbarMessage = "Department removed from college") }
                    refreshCollegeDepartmentsSheet(collegeId)
                    loadColleges(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            collegeDeptSheet = it.collegeDeptSheet.copy(isMutating = false, error = msg),
                        )
                    }
                }
        }
    }

    // =========================================================================
    // 3. ADMIN_DEPARTMENTS
    // =========================================================================
    fun onDepartmentSearchChange(query: String) {
        _uiState.update { it.copy(departmentSearch = query) }
        departmentSearchJob?.cancel()
        departmentSearchJob = viewModelScope.launch {
            delay(300)
            loadDepartments()
        }
    }

    fun setDepartmentStatusFilter(status: String) {
        if (_uiState.value.departmentStatusFilter == status) return
        _uiState.update { it.copy(departmentStatusFilter = status) }
        loadDepartments()
    }

    fun loadDepartments(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isDepartmentsLoading = !refreshing && it.allDepartments.isEmpty(),
                    isDepartmentsRefreshing = refreshing,
                    departmentsError = null,
                )
            }
            val s = _uiState.value
            val query = s.departmentSearch.trim().takeIf { it.isNotEmpty() }
            runCatching { api.listAdminDepartments(status = s.departmentStatusFilter, search = query).data }
                .onSuccess { list ->
                    _uiState.update { state ->
                        val activeList = if (s.departmentStatusFilter == "active" && query == null) {
                            list
                        } else {
                            state.allActiveDepartments
                        }
                        state.copy(
                            allDepartments = list,
                            allActiveDepartments = activeList,
                            departmentsVisibleCount = 20,
                            isDepartmentsLoading = false,
                            isDepartmentsRefreshing = false,
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isDepartmentsLoading = false,
                            isDepartmentsRefreshing = false,
                            departmentsError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun loadMoreDepartments() {
        val s = _uiState.value
        if (!s.departmentsHasMore || s.isDepartmentsLoadingMore) return
        _uiState.update { it.copy(departmentsVisibleCount = it.departmentsVisibleCount + 20) }
    }

    fun createDepartment(name: String, onSuccess: () -> Unit = {}) {
        val trimmed = name.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Department name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.createDepartment(CreateDepartmentRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Department created", allActiveDepartments = emptyList()) }
                    ensureActiveDepartmentsLoaded()
                    loadDepartments(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun updateDepartment(id: String, name: String, isActive: Boolean, onSuccess: () -> Unit = {}) {
        val trimmed = name.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Department name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.updateDepartment(id, UpdateDepartmentRequest(name = trimmed, isActive = isActive)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Department updated", allActiveDepartments = emptyList()) }
                    ensureActiveDepartmentsLoaded()
                    loadDepartments(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun deleteDepartment(id: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.deleteDepartment(id) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Department deactivated", allActiveDepartments = emptyList()) }
                    ensureActiveDepartmentsLoaded()
                    loadDepartments(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    // =========================================================================
    // 4. ADMIN_SESSIONS (100+ SCALE)
    // =========================================================================
    fun onSessionSearchChange(query: String) {
        _uiState.update { it.copy(sessionSearch = query) }
        sessionSearchJob?.cancel()
        sessionSearchJob = viewModelScope.launch {
            delay(300)
            loadSessions(reset = true)
        }
    }

    fun setSessionStatusFilter(status: String) {
        if (_uiState.value.sessionStatusFilter == status) return
        _uiState.update { it.copy(sessionStatusFilter = status) }
        loadSessions(reset = true)
    }

    fun setSessionDeptFilter(dept: EntityRef?) {
        _uiState.update { it.copy(sessionDeptFilter = dept) }
        loadSessions(reset = true)
    }

    fun loadSessions(reset: Boolean, refreshing: Boolean = false) {
        val s = _uiState.value
        if (!reset && (s.isSessionsLoadingMore || !s.sessionsHasMore)) return
        val nextPage = if (reset) 1 else s.sessionsPage + 1

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSessionsLoading = reset && !refreshing && it.sessions.isEmpty(),
                    isSessionsRefreshing = refreshing,
                    isSessionsLoadingMore = !reset,
                    sessionsError = if (reset) null else it.sessionsError,
                    sessionsPaginationError = null,
                )
            }
            val query = s.sessionSearch.trim().takeIf { it.isNotEmpty() }
            runCatching {
                api.listAdminSessions(
                    departmentId = s.sessionDeptFilter?.id,
                    status = s.sessionStatusFilter,
                    search = query,
                    page = nextPage,
                    pageSize = 20,
                )
            }
                .onSuccess { env ->
                    val merged = if (reset) env.data else _uiState.value.sessions + env.data
                    val total = env.meta?.total ?: merged.size
                    val totalPages = env.meta?.totalPages ?: if (env.data.size < 20) nextPage else nextPage + 1
                    _uiState.update {
                        it.copy(
                            sessions = merged.distinctBy { item -> item.id },
                            sessionsPage = nextPage,
                            sessionsTotal = total,
                            sessionsHasMore = nextPage < totalPages && env.data.isNotEmpty(),
                            isSessionsLoading = false,
                            isSessionsRefreshing = false,
                            isSessionsLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isSessionsLoading = false,
                            isSessionsRefreshing = false,
                            isSessionsLoadingMore = false,
                            sessionsError = if (reset) msg else it.sessionsError,
                            sessionsPaginationError = if (!reset) msg else null,
                        )
                    }
                }
        }
    }

    fun createSession(
        departmentId: String,
        name: String,
        startDate: String?,
        endDate: String?,
        onSuccess: () -> Unit = {},
    ) {
        val trimmedName = name.trim()
        if (trimmedName.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Session name must be at least 2 characters") }
            return
        }
        val dateErr = validateSessionDates(startDate, endDate)
        if (dateErr != null) {
            _uiState.update { it.copy(snackbarMessage = dateErr) }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching {
                api.createSession(
                    CreateSessionRequest(
                        departmentId = departmentId,
                        name = trimmedName,
                        startDate = startDate?.trim()?.takeIf { it.isNotEmpty() },
                        endDate = endDate?.trim()?.takeIf { it.isNotEmpty() },
                    ),
                )
            }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Session created") }
                    loadSessions(reset = true, refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun updateSession(
        id: String,
        name: String,
        startDate: String?,
        endDate: String?,
        isActive: Boolean,
        onSuccess: () -> Unit = {},
    ) {
        val trimmedName = name.trim()
        if (trimmedName.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Session name must be at least 2 characters") }
            return
        }
        val dateErr = validateSessionDates(startDate, endDate)
        if (dateErr != null) {
            _uiState.update { it.copy(snackbarMessage = dateErr) }
            return
        }
        val startClean = startDate?.trim().orEmpty()
        val endClean = endDate?.trim().orEmpty()
        val body = buildJsonObject {
            put("name", JsonPrimitive(trimmedName))
            put("startDate", if (startClean.isEmpty()) JsonNull else JsonPrimitive(startClean))
            put("endDate", if (endClean.isEmpty()) JsonNull else JsonPrimitive(endClean))
            put("isActive", JsonPrimitive(isActive))
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.updateSessionRaw(id, body) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Session updated") }
                    loadSessions(reset = true, refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun deleteSession(id: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.deleteSession(id) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Session deactivated") }
                    loadSessions(reset = true, refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    // =========================================================================
    // 5. ADMIN_COURSES
    // =========================================================================
    fun onCourseSearchChange(query: String) {
        _uiState.update { it.copy(courseSearch = query) }
        courseSearchJob?.cancel()
        courseSearchJob = viewModelScope.launch {
            delay(300)
            loadCourses()
        }
    }

    fun setCourseStatusFilter(status: String) {
        if (_uiState.value.courseStatusFilter == status) return
        _uiState.update { it.copy(courseStatusFilter = status) }
        loadCourses()
    }

    fun setCourseDeptFilter(dept: EntityRef?) {
        _uiState.update { it.copy(courseDeptFilter = dept) }
        loadCourses()
    }

    fun setCourseSemesterFilter(semester: Int?) {
        _uiState.update { it.copy(courseSemesterFilter = semester) }
        loadCourses()
    }

    fun loadCourses(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCoursesLoading = !refreshing && it.allCourses.isEmpty(),
                    isCoursesRefreshing = refreshing,
                    coursesError = null,
                )
            }
            val s = _uiState.value
            val query = s.courseSearch.trim().takeIf { it.isNotEmpty() }
            runCatching {
                api.listAdminCourses(
                    departmentId = s.courseDeptFilter?.id,
                    status = s.courseStatusFilter,
                    search = query,
                    semester = s.courseSemesterFilter,
                ).data
            }
                .onSuccess { list ->
                    _uiState.update {
                        it.copy(
                            allCourses = list,
                            coursesVisibleCount = 20,
                            isCoursesLoading = false,
                            isCoursesRefreshing = false,
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isCoursesLoading = false,
                            isCoursesRefreshing = false,
                            coursesError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun loadMoreCourses() {
        val s = _uiState.value
        if (!s.coursesHasMore || s.isCoursesLoadingMore) return
        _uiState.update { it.copy(coursesVisibleCount = it.coursesVisibleCount + 20) }
    }

    fun createCourse(
        departmentId: String,
        name: String,
        description: String?,
        semester: Int?,
        onSuccess: () -> Unit = {},
    ) {
        val trimmedName = name.trim()
        if (trimmedName.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Course name must be at least 2 characters") }
            return
        }
        if (semester != null && semester !in 1..12) {
            _uiState.update { it.copy(snackbarMessage = "Semester must be between 1 and 12") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching {
                api.createCourse(
                    CreateCourseRequest(
                        departmentId = departmentId,
                        name = trimmedName,
                        description = description?.trim()?.takeIf { it.isNotEmpty() },
                        semester = semester,
                    ),
                )
            }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Course created") }
                    loadCourses(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun updateCourse(
        id: String,
        name: String,
        description: String?,
        semester: Int?,
        isActive: Boolean,
        onSuccess: () -> Unit = {},
    ) {
        val trimmedName = name.trim()
        if (trimmedName.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Course name must be at least 2 characters") }
            return
        }
        if (semester != null && semester !in 1..12) {
            _uiState.update { it.copy(snackbarMessage = "Semester must be between 1 and 12") }
            return
        }
        val descClean = description?.trim().orEmpty()
        val body = buildJsonObject {
            put("name", JsonPrimitive(trimmedName))
            put("description", if (descClean.isEmpty()) JsonNull else JsonPrimitive(descClean))
            put("semester", if (semester == null) JsonNull else JsonPrimitive(semester))
            put("isActive", JsonPrimitive(isActive))
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.updateCourseRaw(id, body) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Course updated") }
                    loadCourses(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun deleteCourse(id: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.deleteCourse(id) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Course deactivated") }
                    loadCourses(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    // =========================================================================
    // 6. ADMIN_SEMESTERS
    // =========================================================================
    fun loadSemesters(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSemestersLoading = !refreshing && it.semesters.isEmpty(),
                    isSemestersRefreshing = refreshing,
                    semestersError = null,
                )
            }
            runCatching { api.listSemesters().data.sortedBy { s -> s.number } }
                .onSuccess { list ->
                    _uiState.update {
                        it.copy(
                            semesters = list,
                            isSemestersLoading = false,
                            isSemestersRefreshing = false,
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isSemestersLoading = false,
                            isSemestersRefreshing = false,
                            semestersError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun renameSemester(id: String, name: String) {
        val trimmed = name.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Semester name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.renameSemester(id, RenameSemesterRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Semester renamed") }
                    loadSemesters(refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    // =========================================================================
    // 7. ADMIN_CATALOG
    // =========================================================================
    fun loadCatalogLookups(refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCatalogLoading = !refreshing && it.semesters.isEmpty(),
                    isCatalogRefreshing = refreshing,
                    catalogError = null,
                )
            }
            coroutineScope {
                val semsDef = async { runCatching { api.listSemesters().data.sortedBy { s -> s.number } } }
                val deptsDef = async { runCatching { api.listAdminDepartments(status = "active").data } }

                val sems = semsDef.await().getOrElse { _uiState.value.semesters }
                val depts = deptsDef.await().getOrElse { _uiState.value.allActiveDepartments }

                val currentSem = _uiState.value.selectedCatalogSemester ?: sems.firstOrNull()
                val currentDept = _uiState.value.selectedCatalogDepartment
                    ?: depts.firstOrNull()?.let { EntityRef(it.id, it.name) }

                _uiState.update {
                    it.copy(
                        semesters = sems,
                        allActiveDepartments = depts,
                        selectedCatalogSemester = currentSem,
                        selectedCatalogDepartment = currentDept,
                        isCatalogLoading = false,
                        isCatalogRefreshing = false,
                    )
                }

                if (currentSem != null && currentDept != null) {
                    loadCatalogEntries(currentSem.id, currentDept.id, refreshing = refreshing)
                }
            }
        }
    }

    fun selectCatalogSemester(semester: SemesterItem) {
        _uiState.update { it.copy(selectedCatalogSemester = semester) }
        val deptId = _uiState.value.selectedCatalogDepartment?.id ?: return
        loadCatalogEntries(semester.id, deptId)
    }

    fun selectCatalogDepartment(department: EntityRef) {
        _uiState.update { it.copy(selectedCatalogDepartment = department) }
        val semId = _uiState.value.selectedCatalogSemester?.id ?: return
        loadCatalogEntries(semId, department.id)
    }

    fun refreshCatalog() {
        val semId = _uiState.value.selectedCatalogSemester?.id
        val deptId = _uiState.value.selectedCatalogDepartment?.id
        if (semId != null && deptId != null) {
            loadCatalogEntries(semId, deptId, refreshing = true)
        } else {
            loadCatalogLookups(refreshing = true)
        }
    }

    private fun loadCatalogEntries(semesterId: String, departmentId: String, refreshing: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCatalogLoading = !refreshing,
                    isCatalogRefreshing = refreshing,
                    catalogError = null,
                )
            }
            coroutineScope {
                val catalogDef = async { runCatching { api.listCatalog(semesterId, departmentId).data } }
                val deptCoursesDef = async {
                    runCatching { api.listAdminCourses(departmentId = departmentId, status = "active").data }
                }

                val catalogRes = catalogDef.await()
                val deptCourses = deptCoursesDef.await().getOrDefault(emptyList())

                catalogRes
                    .onSuccess { entries ->
                        _uiState.update {
                            it.copy(
                                catalogEntries = entries,
                                catalogDepartmentCourses = deptCourses,
                                isCatalogLoading = false,
                                isCatalogRefreshing = false,
                            )
                        }
                    }
                    .onFailure { err ->
                        _uiState.update {
                            it.copy(
                                catalogDepartmentCourses = deptCourses,
                                isCatalogLoading = false,
                                isCatalogRefreshing = false,
                                catalogError = ApiErrorMapper.fromThrowable(err).message,
                            )
                        }
                    }
            }
        }
    }

    fun addCatalogCourse(
        semesterId: String,
        departmentId: String,
        courseId: String?,
        newCourseName: String?,
        onSuccess: () -> Unit = {},
    ) {
        val cleanName = newCourseName?.trim()?.takeIf { it.isNotEmpty() }
        if (courseId == null && (cleanName == null || cleanName.length < 2)) {
            _uiState.update { it.copy(snackbarMessage = "Choose a course or enter a course name (min 2 chars)") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching {
                api.addCatalogCourse(
                    AddCatalogCourseRequest(
                        semesterId = semesterId,
                        departmentId = departmentId,
                        courseId = courseId,
                        newCourseName = cleanName,
                    ),
                )
            }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Course added to catalog") }
                    loadCatalogEntries(semesterId, departmentId, refreshing = true)
                    _mutationEvents.tryEmit(Unit)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun renameCatalogCourse(entryId: String, newName: String) {
        val trimmed = newName.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Course name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.renameCatalogCourse(entryId, RenameCatalogCourseRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Catalog course renamed") }
                    refreshCatalog()
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun deleteCatalogCourse(entryId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isMutating = true) }
            runCatching { api.deleteCatalogCourse(entryId) }
                .onSuccess {
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = "Course removed from catalog") }
                    refreshCatalog()
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }
}
