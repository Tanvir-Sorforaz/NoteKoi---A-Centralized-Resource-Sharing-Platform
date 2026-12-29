package com.notekoi.feature.review

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.model.BulkPromoteRequest
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.PromotionRequestItem
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.SemesterCourseItem
import com.notekoi.core.model.UserRoleType
import com.notekoi.core.network.ApiErrorMapper
import com.notekoi.core.network.BatchStudentItem
import com.notekoi.core.network.CreateCategoryRequest
import com.notekoi.core.network.CreateEscalationRequest
import com.notekoi.core.network.ModerationHistoryItem
import com.notekoi.core.network.ModerationQueueItem
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.ReasonRequest
import com.notekoi.core.network.ReportItem
import com.notekoi.core.network.SemesterItem
import com.notekoi.core.network.VerificationCandidateItem
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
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

data class CrScopeInfo(
    val collegeId: String? = null,
    val collegeName: String? = null,
    val departmentId: String? = null,
    val departmentName: String? = null,
    val sessionId: String? = null,
    val sessionName: String? = null,
)

data class CrGovernanceUiState(
    val scope: CrScopeInfo = CrScopeInfo(),
    val colleges: List<EntityRef> = emptyList(),
    val collegeDepartments: List<EntityRef> = emptyList(),
    val studentCollegeFilter: EntityRef? = null,
    val studentDeptFilter: EntityRef? = null,
    val snackbarMessage: String? = null,

    // 1. Upload Queue
    val queueFilter: String = "ALL", // ALL | PENDING | IN_REVIEW
    val queueItems: List<ModerationQueueItem> = emptyList(),
    val queuePage: Int = 1,
    val queueTotal: Int = 0,
    val queueHasMore: Boolean = false,
    val isQueueLoading: Boolean = false,
    val isQueueRefreshing: Boolean = false,
    val isQueueLoadingMore: Boolean = false,
    val queueError: String? = null,
    val queuePaginationError: String? = null,

    // 2. Moderation History
    val historyItems: List<ModerationHistoryItem> = emptyList(),
    val historyPage: Int = 1,
    val historyTotal: Int = 0,
    val historyHasMore: Boolean = false,
    val isHistoryLoading: Boolean = false,
    val isHistoryRefreshing: Boolean = false,
    val isHistoryLoadingMore: Boolean = false,
    val historyError: String? = null,
    val historyPaginationError: String? = null,

    // 3. Bulk Promote
    val bulkSearchQuery: String = "",
    val bulkItems: List<ResourceListItem> = emptyList(),
    val bulkSelectedIds: Set<String> = emptySet(),
    val bulkPage: Int = 1,
    val bulkHasMore: Boolean = false,
    val isBulkLoading: Boolean = false,
    val isBulkRefreshing: Boolean = false,
    val isBulkLoadingMore: Boolean = false,
    val isBulkPromoting: Boolean = false,
    val bulkError: String? = null,
    val bulkPaginationError: String? = null,

    // 4. Student Verification
    val pendingStudents: List<VerificationCandidateItem> = emptyList(),
    val pendingStudentsLimit: Int = 25,
    val pendingStudentsHasMore: Boolean = false,
    val isPendingStudentsLoading: Boolean = false,
    val isPendingStudentsRefreshing: Boolean = false,
    val isPendingStudentsLoadingMore: Boolean = false,
    val pendingStudentsError: String? = null,

    // 5. Batch Directory
    val batchSearchQuery: String = "",
    val batchStudents: List<BatchStudentItem> = emptyList(),
    val batchTotal: Int = 0,
    val isBatchLoading: Boolean = false,
    val isBatchRefreshing: Boolean = false,
    val batchError: String? = null,

    // 6. Batch Reports
    val reportStatusFilter: String = "PENDING", // PENDING | RESOLVED | DISMISSED
    val reports: List<ReportItem> = emptyList(),
    val reportsPage: Int = 1,
    val reportsTotal: Int = 0,
    val reportsHasMore: Boolean = false,
    val isReportsLoading: Boolean = false,
    val isReportsRefreshing: Boolean = false,
    val isReportsLoadingMore: Boolean = false,
    val reportsError: String? = null,
    val reportsPaginationError: String? = null,

    // 7. Course Categories
    val semesters: List<SemesterItem> = emptyList(),
    val selectedSemester: SemesterItem? = null,
    val catalogCourses: List<SemesterCourseItem> = emptyList(),
    val selectedCourse: SemesterCourseItem? = null,
    val isSemestersLoading: Boolean = false,
    val isCatalogLoading: Boolean = false,
    val isCategoryMutating: Boolean = false,
    val catalogError: String? = null,

    // 8. Outgoing Promotion Requests
    val promoStatusFilter: String? = null, // null (All) | PENDING | APPROVED | DISMISSED
    val promoRequests: List<PromotionRequestItem> = emptyList(),
    val promoPage: Int = 1,
    val promoTotal: Int = 0,
    val promoHasMore: Boolean = false,
    val isPromoLoading: Boolean = false,
    val isPromoRefreshing: Boolean = false,
    val isPromoLoadingMore: Boolean = false,
    val promoError: String? = null,
    val promoPaginationError: String? = null,
)

@HiltViewModel
class CrGovernanceViewModel @Inject constructor(
    private val api: NoteKoiApi,
    private val sessionManager: SessionManager,
) : ViewModel() {

    private val _uiState = MutableStateFlow(CrGovernanceUiState())
    val uiState: StateFlow<CrGovernanceUiState> = _uiState.asStateFlow()

    private val _mutationEvents = MutableSharedFlow<Unit>(extraBufferCapacity = 4)
    val mutationEvents: SharedFlow<Unit> = _mutationEvents.asSharedFlow()

    private var bulkSearchJob: Job? = null
    private var batchSearchJob: Job? = null

    init {
        refreshScope()
    }

    private fun refreshScope(): CrScopeInfo {
        val user = (sessionManager.state.value as? SessionState.Authenticated)?.user
        val crRole = user?.roles?.firstOrNull { it.role == UserRoleType.CR || it.role == UserRoleType.CO_CR }
        val profile = user?.profile
        val scope = CrScopeInfo(
            collegeId = crRole?.college?.id ?: profile?.college?.id,
            collegeName = crRole?.college?.name ?: profile?.college?.name,
            departmentId = crRole?.department?.id ?: profile?.department?.id,
            departmentName = crRole?.department?.name ?: profile?.department?.name,
            sessionId = crRole?.session?.id ?: profile?.session?.id,
            sessionName = crRole?.session?.name ?: profile?.session?.name,
        )
        _uiState.update { it.copy(scope = scope) }
        return scope
    }

    fun clearSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    fun ensureLoaded(destination: ReviewDestination) {
        val scope = refreshScope()
        if (destination == ReviewDestination.CR_STUDENT_VERIFICATION && scope.collegeId == null && _uiState.value.colleges.isEmpty()) {
            loadColleges()
        }
        val s = _uiState.value
        when (destination) {
            ReviewDestination.CR_UPLOAD_QUEUE -> if (s.queueItems.isEmpty() && !s.isQueueLoading && s.queueError == null) loadQueue(reset = true)
            ReviewDestination.CR_MODERATION_HISTORY -> if (s.historyItems.isEmpty() && !s.isHistoryLoading && s.historyError == null) loadHistory(reset = true)
            ReviewDestination.CR_BULK_PROMOTE -> if (s.bulkItems.isEmpty() && !s.isBulkLoading && s.bulkError == null) loadBulkPromote(reset = true)
            ReviewDestination.CR_STUDENT_VERIFICATION -> if (s.pendingStudents.isEmpty() && !s.isPendingStudentsLoading && s.pendingStudentsError == null) loadPendingStudents()
            ReviewDestination.CR_BATCH_DIRECTORY -> if (s.batchStudents.isEmpty() && !s.isBatchLoading && s.batchError == null) loadBatchDirectory()
            ReviewDestination.CR_BATCH_REPORTS -> if (s.reports.isEmpty() && !s.isReportsLoading && s.reportsError == null) loadReports(reset = true)
            ReviewDestination.CR_COURSE_CATEGORIES -> if (s.semesters.isEmpty() && !s.isSemestersLoading && s.catalogError == null) loadSemesters()
            ReviewDestination.CR_PROMOTION_REQUESTS -> if (s.promoRequests.isEmpty() && !s.isPromoLoading && s.promoError == null) loadPromotionRequests(reset = true)
            else -> Unit
        }
    }

    // -------------------------------------------------------------------------
    // 1. Upload Queue
    // -------------------------------------------------------------------------
    fun setQueueFilter(filter: String) {
        if (_uiState.value.queueFilter == filter) return
        _uiState.update { it.copy(queueFilter = filter) }
        loadQueue(reset = true)
    }

    fun loadQueue(reset: Boolean = true, refreshing: Boolean = false) {
        val current = _uiState.value
        val nextPage = if (reset) 1 else current.queuePage + 1
        if (!reset && (current.isQueueLoadingMore || !current.queueHasMore)) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isQueueLoading = reset && !refreshing,
                    isQueueRefreshing = refreshing,
                    isQueueLoadingMore = !reset,
                    queueError = if (reset) null else it.queueError,
                    queuePaginationError = if (!reset) null else it.queuePaginationError,
                )
            }
            val stateParam = if (current.queueFilter == "ALL") null else current.queueFilter
            runCatching { api.listModerationQueue(state = stateParam, page = nextPage, pageSize = 20) }
                .onSuccess { res ->
                    val merged = if (reset) res.data else (current.queueItems + res.data).distinctBy { it.id }
                    val totalPages = res.meta?.totalPages ?: if (res.data.size < 20) nextPage else nextPage + 1
                    _uiState.update {
                        it.copy(
                            queueItems = merged,
                            queuePage = nextPage,
                            queueTotal = res.meta?.total ?: merged.size,
                            queueHasMore = nextPage < totalPages && res.data.isNotEmpty(),
                            isQueueLoading = false,
                            isQueueRefreshing = false,
                            isQueueLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isQueueLoading = false,
                            isQueueRefreshing = false,
                            isQueueLoadingMore = false,
                            queueError = if (reset && it.queueItems.isEmpty()) msg else null,
                            queuePaginationError = if (!reset) msg else null,
                            snackbarMessage = if (reset && it.queueItems.isNotEmpty()) msg else it.snackbarMessage,
                        )
                    }
                }
        }
    }

    fun claimReview(id: String) = mutateAndRefresh(
        action = { api.openModeration(id) },
        fallbackMessage = "Resource claimed for review",
        onDone = {
            loadQueue(reset = true)
        },
    )

    fun approveResource(id: String) = mutateAndRefresh(
        action = { api.approveResource(id) },
        fallbackMessage = "Resource approved",
        onDone = {
            _uiState.update { s -> s.copy(queueItems = s.queueItems.filterNot { it.id == id }) }
            loadQueue(reset = true)
            loadHistory(reset = true)
        },
    )

    fun rejectResource(id: String, reason: String) = mutateAndRefresh(
        action = { api.rejectResource(id, ReasonRequest(reason)) },
        fallbackMessage = "Resource rejected",
        onDone = {
            _uiState.update { s -> s.copy(queueItems = s.queueItems.filterNot { it.id == id }) }
            loadQueue(reset = true)
            loadHistory(reset = true)
        },
    )

    // -------------------------------------------------------------------------
    // 2. Moderation History
    // -------------------------------------------------------------------------
    fun loadHistory(reset: Boolean = true, refreshing: Boolean = false) {
        val current = _uiState.value
        val nextPage = if (reset) 1 else current.historyPage + 1
        if (!reset && (current.isHistoryLoadingMore || !current.historyHasMore)) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isHistoryLoading = reset && !refreshing,
                    isHistoryRefreshing = refreshing,
                    isHistoryLoadingMore = !reset,
                    historyError = if (reset) null else it.historyError,
                    historyPaginationError = if (!reset) null else it.historyPaginationError,
                )
            }
            runCatching { api.listModerationHistory(page = nextPage, pageSize = 20) }
                .onSuccess { res ->
                    val merged = if (reset) res.data else (current.historyItems + res.data).distinctBy { it.id }
                    val totalPages = res.meta?.totalPages ?: 1
                    _uiState.update {
                        it.copy(
                            historyItems = merged,
                            historyPage = nextPage,
                            historyTotal = res.meta?.total ?: merged.size,
                            historyHasMore = nextPage < totalPages && res.data.isNotEmpty(),
                            isHistoryLoading = false,
                            isHistoryRefreshing = false,
                            isHistoryLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isHistoryLoading = false,
                            isHistoryRefreshing = false,
                            isHistoryLoadingMore = false,
                            historyError = if (reset && it.historyItems.isEmpty()) msg else null,
                            historyPaginationError = if (!reset) msg else null,
                        )
                    }
                }
        }
    }

    // -------------------------------------------------------------------------
    // 3. Bulk Promote Student Notes
    // -------------------------------------------------------------------------
    fun onBulkSearchChange(query: String) {
        _uiState.update { it.copy(bulkSearchQuery = query) }
        bulkSearchJob?.cancel()
        bulkSearchJob = viewModelScope.launch {
            delay(300)
            loadBulkPromote(reset = true)
        }
    }

    fun loadBulkPromote(reset: Boolean = true, refreshing: Boolean = false) {
        val scope = refreshScope()
        val current = _uiState.value
        if (!reset && (current.isBulkLoadingMore || !current.bulkHasMore)) return
        val startPage = if (reset) 1 else current.bulkPage + 1

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isBulkLoading = reset && !refreshing,
                    isBulkRefreshing = refreshing,
                    isBulkLoadingMore = !reset,
                    bulkError = if (reset) null else it.bulkError,
                    bulkPaginationError = if (!reset) null else it.bulkPaginationError,
                )
            }
            runCatching {
                val collected = mutableListOf<ResourceListItem>()
                var page = startPage
                var hasMore = false
                var fetches = 0
                val keyword = _uiState.value.bulkSearchQuery.trim().ifBlank { null }

                while (fetches < 3) {
                    val res = api.listResources(
                        keyword = keyword,
                        collegeId = scope.collegeId,
                        departmentId = scope.departmentId,
                        sort = "newest",
                        page = page,
                        pageSize = 30,
                    )
                    val eligible = filterEligibleBulkPromoteResources(
                        items = res.data,
                        crCollegeId = scope.collegeId,
                        crDepartmentId = scope.departmentId,
                        crSessionId = scope.sessionId,
                    )
                    collected.addAll(eligible)
                    val totalPages = res.meta?.totalPages ?: 1
                    hasMore = page < totalPages && res.data.isNotEmpty()
                    fetches++
                    if (collected.isNotEmpty() || !hasMore) break
                    page++
                }
                Triple(collected, page, hasMore)
            }.onSuccess { (newEligible, lastPage, hasMore) ->
                val merged = if (reset) newEligible else (current.bulkItems + newEligible).distinctBy { it.id }
                val validIds = merged.map { it.id }.toSet()
                _uiState.update {
                    it.copy(
                        bulkItems = merged,
                        bulkSelectedIds = if (reset) it.bulkSelectedIds.intersect(validIds) else it.bulkSelectedIds,
                        bulkPage = lastPage,
                        bulkHasMore = hasMore,
                        isBulkLoading = false,
                        isBulkRefreshing = false,
                        isBulkLoadingMore = false,
                    )
                }
            }.onFailure { err ->
                val msg = ApiErrorMapper.fromThrowable(err).message
                _uiState.update {
                    it.copy(
                        isBulkLoading = false,
                        isBulkRefreshing = false,
                        isBulkLoadingMore = false,
                        bulkError = if (reset && it.bulkItems.isEmpty()) msg else null,
                        bulkPaginationError = if (!reset) msg else null,
                    )
                }
            }
        }
    }

    fun toggleBulkSelection(id: String) {
        _uiState.update { state ->
            val current = state.bulkSelectedIds
            if (id in current) {
                state.copy(bulkSelectedIds = current - id)
            } else if (current.size >= 50) {
                state.copy(snackbarMessage = "Maximum 50 notes can be promoted per batch")
            } else {
                state.copy(bulkSelectedIds = current + id)
            }
        }
    }

    fun selectAllLoadedBulk() {
        _uiState.update { state ->
            val capped = state.bulkItems.take(50).map { it.id }.toSet()
            val extraNote = if (state.bulkItems.size > 50) "Selected first 50 notes (max per batch)" else null
            state.copy(bulkSelectedIds = capped, snackbarMessage = extraNote ?: state.snackbarMessage)
        }
    }

    fun clearBulkSelection() {
        _uiState.update { it.copy(bulkSelectedIds = emptySet()) }
    }

    fun confirmBulkPromote() {
        val ids = _uiState.value.bulkSelectedIds.take(50)
        if (ids.isEmpty() || _uiState.value.isBulkPromoting) return

        viewModelScope.launch {
            _uiState.update { it.copy(isBulkPromoting = true) }
            runCatching { api.bulkPromoteResources(BulkPromoteRequest(ids)) }
                .onSuccess { res ->
                    val promoted = res.data.promotedIds.toSet().ifEmpty { ids.toSet() }
                    val count = res.data.promotedCount
                    _uiState.update { s ->
                        s.copy(
                            isBulkPromoting = false,
                            bulkItems = s.bulkItems.filterNot { it.id in promoted },
                            bulkSelectedIds = s.bulkSelectedIds - promoted,
                            snackbarMessage = "Promoted $count ${if (count == 1) "note" else "notes"} to Platform",
                        )
                    }
                    _mutationEvents.tryEmit(Unit)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isBulkPromoting = false,
                            snackbarMessage = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    // -------------------------------------------------------------------------
    // 4. Student Verification
    // -------------------------------------------------------------------------
    private fun loadColleges() {
        viewModelScope.launch {
            runCatching { api.listColleges().data }
                .onSuccess { list -> _uiState.update { it.copy(colleges = list) } }
        }
    }

    fun setStudentCollegeFilter(college: EntityRef?) {
        _uiState.update {
            it.copy(
                studentCollegeFilter = college,
                studentDeptFilter = null,
                collegeDepartments = emptyList(),
            )
        }
        if (college != null) {
            viewModelScope.launch {
                runCatching { api.listCollegeDepartments(college.id).data.departments }
                    .onSuccess { depts -> _uiState.update { it.copy(collegeDepartments = depts) } }
            }
        }
        loadPendingStudents()
    }

    fun setStudentDeptFilter(dept: EntityRef?) {
        _uiState.update { it.copy(studentDeptFilter = dept) }
        loadPendingStudents()
    }

    fun loadPendingStudents(refreshing: Boolean = false, loadMore: Boolean = false) {
        val current = _uiState.value
        val scope = current.scope
        val targetLimit = if (loadMore) (current.pendingStudentsLimit + 25).coerceAtMost(100) else current.pendingStudentsLimit

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isPendingStudentsLoading = !refreshing && !loadMore && it.pendingStudents.isEmpty(),
                    isPendingStudentsRefreshing = refreshing,
                    isPendingStudentsLoadingMore = loadMore,
                    pendingStudentsError = null,
                )
            }
            runCatching {
                api.listPendingStudents(
                    status = "PENDING_VERIFICATION",
                    collegeId = scope.collegeId ?: current.studentCollegeFilter?.id,
                    departmentId = if (scope.collegeId == null) current.studentDeptFilter?.id else null,
                    limit = targetLimit,
                )
            }
                .onSuccess { res ->
                    _uiState.update {
                        it.copy(
                            pendingStudents = res.data,
                            pendingStudentsLimit = targetLimit,
                            pendingStudentsHasMore = res.data.size >= targetLimit && targetLimit < 100,
                            isPendingStudentsLoading = false,
                            isPendingStudentsRefreshing = false,
                            isPendingStudentsLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isPendingStudentsLoading = false,
                            isPendingStudentsRefreshing = false,
                            isPendingStudentsLoadingMore = false,
                            pendingStudentsError = if (it.pendingStudents.isEmpty()) msg else null,
                            snackbarMessage = if (it.pendingStudents.isNotEmpty()) msg else it.snackbarMessage,
                        )
                    }
                }
        }
    }

    fun approveStudent(profileId: String) = mutateAndRefresh(
        action = { api.approveStudent(profileId) },
        fallbackMessage = "Student verified",
        onDone = {
            _uiState.update { s -> s.copy(pendingStudents = s.pendingStudents.filterNot { it.profileId == profileId }) }
            loadPendingStudents(refreshing = true)
            loadBatchDirectory(refreshing = true)
        },
    )

    fun rejectStudent(profileId: String, reason: String) = mutateAndRefresh(
        action = { api.rejectStudent(profileId, ReasonRequest(reason)) },
        fallbackMessage = "Student registration rejected",
        onDone = {
            _uiState.update { s -> s.copy(pendingStudents = s.pendingStudents.filterNot { it.profileId == profileId }) }
            loadPendingStudents(refreshing = true)
        },
    )

    // -------------------------------------------------------------------------
    // 5. Batch Directory
    // -------------------------------------------------------------------------
    fun onBatchSearchChange(query: String) {
        _uiState.update { it.copy(batchSearchQuery = query) }
        batchSearchJob?.cancel()
        batchSearchJob = viewModelScope.launch {
            delay(300)
            loadBatchDirectory()
        }
    }

    fun loadBatchDirectory(refreshing: Boolean = false) {
        val q = _uiState.value.batchSearchQuery.trim().ifBlank { null }
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isBatchLoading = !refreshing && it.batchStudents.isEmpty(),
                    isBatchRefreshing = refreshing,
                    batchError = null,
                )
            }
            runCatching { api.listBatchStudents(q = q, limit = 100) }
                .onSuccess { res ->
                    _uiState.update {
                        it.copy(
                            batchStudents = res.data,
                            batchTotal = res.meta?.total ?: res.data.size,
                            isBatchLoading = false,
                            isBatchRefreshing = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isBatchLoading = false,
                            isBatchRefreshing = false,
                            batchError = if (it.batchStudents.isEmpty()) msg else null,
                            snackbarMessage = if (it.batchStudents.isNotEmpty()) msg else it.snackbarMessage,
                        )
                    }
                }
        }
    }

    // -------------------------------------------------------------------------
    // 6. Batch Reports
    // -------------------------------------------------------------------------
    fun setReportStatus(status: String) {
        if (_uiState.value.reportStatusFilter == status) return
        _uiState.update { it.copy(reportStatusFilter = status) }
        loadReports(reset = true)
    }

    fun loadReports(reset: Boolean = true, refreshing: Boolean = false) {
        val current = _uiState.value
        val nextPage = if (reset) 1 else current.reportsPage + 1
        if (!reset && (current.isReportsLoadingMore || !current.reportsHasMore)) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isReportsLoading = reset && !refreshing,
                    isReportsRefreshing = refreshing,
                    isReportsLoadingMore = !reset,
                    reportsError = if (reset) null else it.reportsError,
                    reportsPaginationError = if (!reset) null else it.reportsPaginationError,
                )
            }
            runCatching { api.listReports(status = current.reportStatusFilter, page = nextPage, pageSize = 20) }
                .onSuccess { res ->
                    val merged = if (reset) res.data else (current.reports + res.data).distinctBy { it.id }
                    val totalPages = res.meta?.totalPages ?: 1
                    _uiState.update {
                        it.copy(
                            reports = merged,
                            reportsPage = nextPage,
                            reportsTotal = res.meta?.total ?: merged.size,
                            reportsHasMore = nextPage < totalPages && res.data.isNotEmpty(),
                            isReportsLoading = false,
                            isReportsRefreshing = false,
                            isReportsLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isReportsLoading = false,
                            isReportsRefreshing = false,
                            isReportsLoadingMore = false,
                            reportsError = if (reset && it.reports.isEmpty()) msg else null,
                            reportsPaginationError = if (!reset) msg else null,
                        )
                    }
                }
        }
    }

    fun resolveReport(id: String) = mutateAndRefresh(
        action = { api.resolveReport(id) },
        fallbackMessage = "Report resolved",
        onDone = { loadReports(reset = true) },
    )

    fun dismissReport(id: String) = mutateAndRefresh(
        action = { api.dismissReport(id) },
        fallbackMessage = "Report dismissed",
        onDone = { loadReports(reset = true) },
    )

    fun escalateReport(reportId: String, reason: String) = mutateAndRefresh(
        action = { api.createEscalation(CreateEscalationRequest(reportId = reportId, reason = reason)) },
        fallbackMessage = "Report escalated to Sub Admin",
        onDone = { loadReports(reset = true) },
    )

    // -------------------------------------------------------------------------
    // 7. Course Categories
    // -------------------------------------------------------------------------
    fun loadSemesters() {
        val scope = refreshScope()
        viewModelScope.launch {
            _uiState.update { it.copy(isSemestersLoading = true, catalogError = null) }
            runCatching { api.listSemesters().data.sortedBy { it.number } }
                .onSuccess { sems ->
                    val chosen = _uiState.value.selectedSemester?.let { cur ->
                        sems.firstOrNull { it.id == cur.id }
                    } ?: sems.firstOrNull()
                    _uiState.update {
                        it.copy(
                            semesters = sems,
                            selectedSemester = chosen,
                            isSemestersLoading = false,
                        )
                    }
                    if (chosen != null && !scope.departmentId.isNullOrBlank()) {
                        loadCatalog(chosen.id, scope.departmentId)
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isSemestersLoading = false,
                            catalogError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun selectSemester(semester: SemesterItem) {
        _uiState.update {
            it.copy(
                selectedSemester = semester,
                selectedCourse = null,
                catalogCourses = emptyList(),
            )
        }
        val deptId = _uiState.value.scope.departmentId ?: return
        loadCatalog(semester.id, deptId)
    }

    fun refreshCatalog() {
        val semId = _uiState.value.selectedSemester?.id
        val deptId = _uiState.value.scope.departmentId
        if (semId != null && !deptId.isNullOrBlank()) {
            loadCatalog(semId, deptId)
        } else {
            loadSemesters()
        }
    }

    private fun loadCatalog(semesterId: String, departmentId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isCatalogLoading = true, catalogError = null) }
            runCatching { api.listCatalog(semesterId = semesterId, departmentId = departmentId).data }
                .onSuccess { courses ->
                    val currentId = _uiState.value.selectedCourse?.id
                    val selected = courses.firstOrNull { it.id == currentId } ?: courses.firstOrNull()
                    _uiState.update {
                        it.copy(
                            catalogCourses = courses,
                            selectedCourse = selected,
                            isCatalogLoading = false,
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            isCatalogLoading = false,
                            catalogError = ApiErrorMapper.fromThrowable(err).message,
                        )
                    }
                }
        }
    }

    fun selectCatalogCourse(course: SemesterCourseItem) {
        _uiState.update { it.copy(selectedCourse = course) }
    }

    fun createCategory(name: String) {
        val course = _uiState.value.selectedCourse ?: return
        val semId = _uiState.value.selectedSemester?.id ?: return
        val deptId = _uiState.value.scope.departmentId ?: return
        val trimmed = name.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Category name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isCategoryMutating = true) }
            runCatching { api.createCategory(course.id, CreateCategoryRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isCategoryMutating = false, snackbarMessage = "Category \"$trimmed\" added") }
                    loadCatalog(semId, deptId)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isCategoryMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message)
                    }
                }
        }
    }

    fun renameCategory(categoryId: String, newName: String) {
        val course = _uiState.value.selectedCourse ?: return
        val semId = _uiState.value.selectedSemester?.id ?: return
        val deptId = _uiState.value.scope.departmentId ?: return
        val trimmed = newName.trim()
        if (trimmed.length < 2) {
            _uiState.update { it.copy(snackbarMessage = "Category name must be at least 2 characters") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isCategoryMutating = true) }
            runCatching { api.updateCategory(course.id, categoryId, CreateCategoryRequest(trimmed)) }
                .onSuccess {
                    _uiState.update { it.copy(isCategoryMutating = false, snackbarMessage = "Category renamed to \"$trimmed\"") }
                    loadCatalog(semId, deptId)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isCategoryMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message)
                    }
                }
        }
    }

    fun deleteCategory(categoryId: String) {
        val course = _uiState.value.selectedCourse ?: return
        val semId = _uiState.value.selectedSemester?.id ?: return
        val deptId = _uiState.value.scope.departmentId ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isCategoryMutating = true) }
            runCatching { api.deleteCategory(course.id, categoryId) }
                .onSuccess {
                    _uiState.update { it.copy(isCategoryMutating = false, snackbarMessage = "Category removed") }
                    loadCatalog(semId, deptId)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isCategoryMutating = false, snackbarMessage = ApiErrorMapper.fromThrowable(err).message)
                    }
                }
        }
    }

    // -------------------------------------------------------------------------
    // 8. Outgoing Teacher Promotion Requests
    // -------------------------------------------------------------------------
    fun setPromoStatus(status: String?) {
        if (_uiState.value.promoStatusFilter == status) return
        _uiState.update { it.copy(promoStatusFilter = status) }
        loadPromotionRequests(reset = true)
    }

    fun loadPromotionRequests(reset: Boolean = true, refreshing: Boolean = false) {
        val current = _uiState.value
        val nextPage = if (reset) 1 else current.promoPage + 1
        if (!reset && (current.isPromoLoadingMore || !current.promoHasMore)) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isPromoLoading = reset && !refreshing,
                    isPromoRefreshing = refreshing,
                    isPromoLoadingMore = !reset,
                    promoError = if (reset) null else it.promoError,
                    promoPaginationError = if (!reset) null else it.promoPaginationError,
                )
            }
            runCatching { api.listPromotionRequests(status = current.promoStatusFilter, page = nextPage, pageSize = 20) }
                .onSuccess { res ->
                    val merged = if (reset) res.data else (current.promoRequests + res.data).distinctBy { it.id }
                    val totalPages = res.meta?.totalPages ?: 1
                    _uiState.update {
                        it.copy(
                            promoRequests = merged,
                            promoPage = nextPage,
                            promoTotal = res.meta?.total ?: merged.size,
                            promoHasMore = nextPage < totalPages && res.data.isNotEmpty(),
                            isPromoLoading = false,
                            isPromoRefreshing = false,
                            isPromoLoadingMore = false,
                        )
                    }
                }
                .onFailure { err ->
                    val msg = ApiErrorMapper.fromThrowable(err).message
                    _uiState.update {
                        it.copy(
                            isPromoLoading = false,
                            isPromoRefreshing = false,
                            isPromoLoadingMore = false,
                            promoError = if (reset && it.promoRequests.isEmpty()) msg else null,
                            promoPaginationError = if (!reset) msg else null,
                        )
                    }
                }
        }
    }

    private fun mutateAndRefresh(
        action: suspend () -> com.notekoi.core.model.ApiEnvelope<*>,
        fallbackMessage: String,
        onDone: () -> Unit,
    ) {
        viewModelScope.launch {
            runCatching { action() }
                .onSuccess { res ->
                    _uiState.update { it.copy(snackbarMessage = res.message.ifBlank { fallbackMessage }) }
                    _mutationEvents.tryEmit(Unit)
                    onDone()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(snackbarMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }
}
