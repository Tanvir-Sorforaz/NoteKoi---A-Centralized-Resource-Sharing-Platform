package com.notekoi.feature.library

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.model.CategoryItem
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceType
import com.notekoi.core.model.SemesterCourseItem
import com.notekoi.core.model.SemesterDetailResponse
import com.notekoi.core.model.UploaderType
import com.notekoi.core.model.UserRoleType
import com.notekoi.core.model.UserType
import com.notekoi.core.network.*
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class LibraryRoleMode {
    GUEST,
    STUDENT,
    TEACHER,
    ADMIN,
}

enum class TeacherLibrarySubTab {
    MY_COURSES,
    PLATFORM,
}

data class LibraryUiState(
    val roleMode: LibraryRoleMode = LibraryRoleMode.STUDENT,
    val isCr: Boolean = false,
    val isPlatformAdmin: Boolean = false,
    val teacherSubTab: TeacherLibrarySubTab = TeacherLibrarySubTab.MY_COURSES,
    val keyword: String = "",
    val selectedType: ResourceType? = null,
    val sort: String = "newest",
    val items: List<ResourceListItem> = emptyList(),
    val semesters: List<SemesterItem> = emptyList(),
    val selectedSemesterNumber: Int = 1,
    val selectedSemesterDetail: SemesterDetailResponse? = null,
    val selectedCourse: SemesterCourseItem? = null,
    val selectedCategory: CategoryItem? = null,
    val teacherCourses: List<SemesterCourseItem> = emptyList(),
    val catalogCoursesForTeacher: List<SemesterCourseItem> = emptyList(),
    val isFilterSheetVisible: Boolean = false,
    val isManageCategoriesVisible: Boolean = false,
    val isTeacherCourseLinkerVisible: Boolean = false,
    val includeOtherColleges: Boolean = false,
    val isLoading: Boolean = false,
    val isActionLoading: Boolean = false,
    val errorMessage: String? = null,
    val actionMessage: String? = null,
)

@OptIn(FlowPreview::class)
@HiltViewModel
class LibraryViewModel @Inject constructor(
    private val api: NoteKoiApi,
    private val sessionManager: SessionManager,
) : ViewModel() {

    val session: StateFlow<SessionState> = sessionManager.state

    private val _uiState = MutableStateFlow(LibraryUiState())
    val uiState: StateFlow<LibraryUiState> = _uiState.asStateFlow()

    private val keywordQuery = MutableStateFlow("")

    init {
        sessionManager.state
            .onEach { sessionState ->
                val user = (sessionState as? SessionState.Authenticated)?.user
                val isCr = user?.roles?.any { it.role == UserRoleType.CR || it.role == UserRoleType.CO_CR } == true
                val isSubAdmin = user?.roles?.any { it.role == UserRoleType.SUB_ADMIN } == true
                val isPlatformAdmin = user?.roles?.any { it.role == UserRoleType.PLATFORM_ADMIN } == true

                val roleMode = when {
                    user == null -> LibraryRoleMode.GUEST
                    user.type == UserType.TEACHER -> LibraryRoleMode.TEACHER
                    isSubAdmin || isPlatformAdmin -> LibraryRoleMode.ADMIN
                    else -> LibraryRoleMode.STUDENT
                }

                val previousRoleMode = _uiState.value.roleMode
                _uiState.update {
                    it.copy(
                        roleMode = roleMode,
                        isCr = isCr,
                        isPlatformAdmin = isPlatformAdmin,
                        includeOtherColleges = user?.profile?.includeOtherColleges ?: false,
                    )
                }

                if (previousRoleMode != roleMode || (roleMode == LibraryRoleMode.GUEST && _uiState.value.items.isEmpty())) {
                    loadInitialData(roleMode)
                }
            }
            .launchIn(viewModelScope)

        keywordQuery
            .debounce(300)
            .distinctUntilChanged()
            .onEach {
                val current = _uiState.value
                if (current.selectedCourse != null) {
                    loadCourseResources(current.selectedCourse, current.selectedCategory)
                } else if (current.roleMode == LibraryRoleMode.TEACHER && current.teacherSubTab == TeacherLibrarySubTab.PLATFORM) {
                    loadTeacherPlatform()
                } else {
                    loadResources()
                }
            }
            .launchIn(viewModelScope)
    }

    private fun loadInitialData(roleMode: LibraryRoleMode) {
        when (roleMode) {
            LibraryRoleMode.GUEST -> loadResources()
            LibraryRoleMode.STUDENT -> loadSemesters()
            LibraryRoleMode.TEACHER -> loadTeacherCourses()
            LibraryRoleMode.ADMIN -> loadResources()
        }
    }

    fun onKeywordChange(value: String) {
        _uiState.update { it.copy(keyword = value) }
        keywordQuery.value = value
    }

    fun setTeacherSubTab(tab: TeacherLibrarySubTab) {
        _uiState.update { it.copy(teacherSubTab = tab, errorMessage = null) }
        if (tab == TeacherLibrarySubTab.MY_COURSES) {
            loadTeacherCourses()
        } else {
            loadTeacherPlatform()
        }
    }

    fun selectSemester(number: Int) {
        _uiState.update { it.copy(selectedSemesterNumber = number, selectedCourse = null, errorMessage = null) }
        if (number == 0) {
            loadResources()
        } else {
            val sem = _uiState.value.semesters.find { it.number == number }
            if (sem != null) {
                loadSemesterDetail(sem.id)
            }
        }
    }

    fun selectCourse(course: SemesterCourseItem?) {
        _uiState.update { it.copy(selectedCourse = course, selectedCategory = null, items = emptyList()) }
        if (course != null) {
            loadCourseResources(course, null)
        }
    }

    fun selectCategory(category: CategoryItem?) {
        val course = _uiState.value.selectedCourse ?: return
        _uiState.update { it.copy(selectedCategory = category) }
        loadCourseResources(course, category)
    }

    fun backToCourses() {
        _uiState.update { it.copy(selectedCourse = null, selectedCategory = null, items = emptyList()) }
        if (_uiState.value.selectedSemesterNumber == 0) {
            loadResources()
        }
    }

    fun toggleOtherColleges() {
        val next = !_uiState.value.includeOtherColleges
        viewModelScope.launch {
            runCatching { api.updateStudentOtherColleges(UpdateStudentProfileRequest(next)).data }
                .onSuccess { updated ->
                    sessionManager.updateUser(updated)
                    _uiState.update { it.copy(includeOtherColleges = next) }
                    loadResources()
                }
        }
    }

    fun setFilterSheetVisible(visible: Boolean) {
        _uiState.update { it.copy(isFilterSheetVisible = visible) }
    }

    fun setFilterType(type: ResourceType?) {
        _uiState.update { it.copy(selectedType = if (it.selectedType == type) null else type) }
        loadResources()
    }

    fun setFilterSort(sort: String) {
        _uiState.update { it.copy(sort = sort) }
    }

    fun resetFilters() {
        _uiState.update {
            it.copy(
                keyword = "",
                selectedType = null,
                sort = "newest",
            )
        }
        keywordQuery.value = ""
        loadResources()
    }

    fun applyFilters() {
        _uiState.update { it.copy(isFilterSheetVisible = false) }
        loadResources()
    }

    fun setManageCategoriesVisible(visible: Boolean) {
        _uiState.update { it.copy(isManageCategoriesVisible = visible) }
    }

    fun createCategory(name: String) {
        val course = _uiState.value.selectedCourse ?: return
        val trimmed = name.trim()
        if (trimmed.isEmpty()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, actionMessage = null) }
            runCatching { api.createCategory(course.id, CreateCategoryRequest(trimmed)).data }
                .onSuccess { newCat ->
                    val updatedCategories = course.categories + newCat
                    val updatedCourse = course.copy(categories = updatedCategories)
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            selectedCourse = updatedCourse,
                            actionMessage = "Category \"${newCat.name}\" created",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isActionLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun renameCategory(categoryId: String, newName: String) {
        val course = _uiState.value.selectedCourse ?: return
        val trimmed = newName.trim()
        if (trimmed.isEmpty()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, actionMessage = null) }
            runCatching { api.updateCategory(course.id, categoryId, CreateCategoryRequest(trimmed)).data }
                .onSuccess { updatedCat ->
                    val updatedCategories = course.categories.map { if (it.id == categoryId) updatedCat else it }
                    val updatedCourse = course.copy(categories = updatedCategories)
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            selectedCourse = updatedCourse,
                            selectedCategory = if (it.selectedCategory?.id == categoryId) updatedCat else it.selectedCategory,
                            actionMessage = "Renamed to \"${updatedCat.name}\"",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isActionLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun deleteCategory(categoryId: String) {
        val course = _uiState.value.selectedCourse ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true, actionMessage = null) }
            runCatching { api.deleteCategory(course.id, categoryId).data }
                .onSuccess {
                    val updatedCategories = course.categories.filter { it.id != categoryId }
                    val updatedCourse = course.copy(categories = updatedCategories)
                    _uiState.update {
                        it.copy(
                            isActionLoading = false,
                            selectedCourse = updatedCourse,
                            selectedCategory = if (it.selectedCategory?.id == categoryId) null else it.selectedCategory,
                            actionMessage = "Category deleted",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isActionLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    fun setTeacherCourseLinkerVisible(visible: Boolean) {
        _uiState.update { it.copy(isTeacherCourseLinkerVisible = visible) }
        if (visible && _uiState.value.catalogCoursesForTeacher.isEmpty()) {
            loadCatalogCoursesForTeacher()
        }
    }

    private fun loadCatalogCoursesForTeacher() {
        viewModelScope.launch {
            runCatching {
                val sems = api.listSemesters().data
                val all = mutableListOf<SemesterCourseItem>()
                sems.forEach { sem ->
                    val detail = api.getSemesterDetail(sem.id).data
                    all.addAll(detail.courses)
                }
                all.distinctBy { it.id }
            }.onSuccess { courses ->
                _uiState.update { it.copy(catalogCoursesForTeacher = courses) }
            }
        }
    }

    fun toggleTeacherCourseLink(course: SemesterCourseItem) {
        val isLinked = _uiState.value.teacherCourses.any { it.id == course.id }
        viewModelScope.launch {
            _uiState.update { it.copy(isActionLoading = true) }
            if (isLinked) {
                runCatching { api.removeTeacherCourse(course.id).data }
                    .onSuccess {
                        _uiState.update { state ->
                            state.copy(
                                isActionLoading = false,
                                teacherCourses = state.teacherCourses.filter { it.id != course.id },
                                actionMessage = "Unlinked from ${course.displayName()}",
                            )
                        }
                    }
                    .onFailure { err ->
                        _uiState.update { it.copy(isActionLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                    }
            } else {
                val user = (sessionManager.state.value as? SessionState.Authenticated)?.user
                val deptId = user?.profile?.departments?.firstOrNull()?.id ?: user?.profile?.department?.id ?: ""
                val semId = _uiState.value.semesters.firstOrNull()?.id ?: ""
                runCatching {
                    api.addTeacherCourse(
                        AddTeacherCourseRequest(
                            semesterId = semId,
                            departmentId = deptId,
                            courseId = course.courseId,
                        )
                    ).data
                }
                    .onSuccess {
                        _uiState.update { state ->
                            state.copy(
                                isActionLoading = false,
                                teacherCourses = state.teacherCourses + course,
                                actionMessage = "Linked to ${course.displayName()}",
                            )
                        }
                    }
                    .onFailure { err ->
                        _uiState.update { it.copy(isActionLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                    }
            }
        }
    }

    fun clearActionMessage() {
        _uiState.update { it.copy(actionMessage = null) }
    }

    fun loadActiveMode() {
        val current = _uiState.value
        if (current.selectedCourse != null) {
            loadCourseResources(current.selectedCourse, current.selectedCategory)
            return
        }
        when (current.roleMode) {
            LibraryRoleMode.GUEST, LibraryRoleMode.ADMIN -> loadResources()
            LibraryRoleMode.STUDENT -> {
                if (current.selectedSemesterNumber == 0) loadResources()
                else loadSemesters()
            }
            LibraryRoleMode.TEACHER -> {
                if (current.teacherSubTab == TeacherLibrarySubTab.MY_COURSES) loadTeacherCourses()
                else loadTeacherPlatform()
            }
        }
    }

    fun loadResources() {
        val snapshot = _uiState.value
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching {
                api.listResources(
                    keyword = snapshot.keyword.trim().takeIf { it.isNotEmpty() },
                    resourceType = snapshot.selectedType?.name,
                    sort = snapshot.sort,
                    page = 1,
                    pageSize = 20,
                ).data
            }
                .onSuccess { list -> _uiState.update { it.copy(isLoading = false, items = list) } }
                .onFailure { err ->
                    _uiState.update { it.copy(isLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    private fun loadSemesters() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.listSemesters().data }
                .onSuccess { list ->
                    _uiState.update { it.copy(semesters = list) }
                    val currentNum = _uiState.value.selectedSemesterNumber
                    val semToLoad = list.find { it.number == currentNum } ?: list.firstOrNull()
                    if (semToLoad != null) {
                        _uiState.update { it.copy(selectedSemesterNumber = semToLoad.number) }
                        loadSemesterDetail(semToLoad.id)
                    } else {
                        _uiState.update { it.copy(isLoading = false) }
                    }
                }
                .onFailure { err ->
                    _uiState.update { it.copy(isLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    private fun loadSemesterDetail(semesterId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.getSemesterDetail(semesterId).data }
                .onSuccess { detail ->
                    _uiState.update {
                        it.copy(isLoading = false, selectedSemesterDetail = detail, selectedCourse = null)
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message)
                    }
                }
        }
    }

    private fun loadCourseResources(course: SemesterCourseItem, category: CategoryItem?) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching {
                api.listResources(
                    semesterCourseId = course.id,
                    categoryId = if (category?.isSystem == false) category.id else null,
                    keyword = _uiState.value.keyword.trim().takeIf { it.isNotEmpty() },
                    pageSize = 30,
                ).data
            }
                .onSuccess { list ->
                    val filtered = if (category != null && category.id == null && category.isSystem) {
                        list.filter { it.uploaderType == UploaderType.TEACHER }
                    } else {
                        list
                    }
                    _uiState.update { it.copy(isLoading = false, items = filtered) }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(isLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message)
                    }
                }
        }
    }

    private fun loadTeacherCourses() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.listTeacherCourses().data }
                .onSuccess { list -> _uiState.update { it.copy(isLoading = false, teacherCourses = list) } }
                .onFailure { err ->
                    _uiState.update { it.copy(isLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }

    private fun loadTeacherPlatform() {
        val keyword = _uiState.value.keyword.trim().takeIf { it.isNotEmpty() }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.listTeacherPlatformResources(keyword = keyword).data }
                .onSuccess { list -> _uiState.update { it.copy(isLoading = false, items = list) } }
                .onFailure { err ->
                    _uiState.update { it.copy(isLoading = false, errorMessage = ApiErrorMapper.fromThrowable(err).message) }
                }
        }
    }
}
