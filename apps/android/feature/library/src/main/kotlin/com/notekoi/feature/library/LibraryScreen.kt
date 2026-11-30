package com.notekoi.feature.library

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.notekoi.core.auth.SessionState
import com.notekoi.core.model.AccountStatus
import com.notekoi.core.model.AudienceType
import com.notekoi.core.model.CategoryItem
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.MeResponse
import com.notekoi.core.model.ProfileVerificationStatus
import com.notekoi.core.model.PublicRole
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceState
import com.notekoi.core.model.ResourceType
import com.notekoi.core.model.RoleScope
import com.notekoi.core.model.SemesterCourseItem
import com.notekoi.core.model.SemesterDetailResponse
import com.notekoi.core.model.UploaderType
import com.notekoi.core.model.UserProfileView
import com.notekoi.core.model.UserRoleType
import com.notekoi.core.model.UserType
import com.notekoi.core.ui.components.NoteKoiCourseCard
import com.notekoi.core.ui.components.NoteKoiEmptyState
import com.notekoi.core.ui.components.NoteKoiErrorState
import com.notekoi.core.ui.components.NoteKoiLoadingState
import com.notekoi.core.ui.components.NoteKoiResourceCard
import com.notekoi.core.ui.components.NoteKoiTopAppBar
import com.notekoi.core.ui.theme.NoteKoiTheme

@Composable
fun LibraryScreen(
    onOpenResource: (String) -> Unit,
    onProfileClick: () -> Unit = {},
    viewModel: LibraryViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val session by viewModel.session.collectAsStateWithLifecycle()
    val user = (session as? SessionState.Authenticated)?.user

    val snackbarHostState = remember { SnackbarHostState() }
    LaunchedEffect(state.actionMessage) {
        state.actionMessage?.let {
            snackbarHostState.showSnackbar(it)
            viewModel.clearActionMessage()
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        containerColor = MaterialTheme.colorScheme.background,
    ) { innerPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            if (state.selectedCourse != null) {
                CourseDetailContent(
                    course = state.selectedCourse!!,
                    selectedCategory = state.selectedCategory,
                    resources = state.items,
                    isLoading = state.isLoading,
                    errorMessage = state.errorMessage,
                    isCr = state.isCr,
                    onBack = viewModel::backToCourses,
                    onSelectCategory = viewModel::selectCategory,
                    onOpenManageCategories = { viewModel.setManageCategoriesVisible(true) },
                    onOpenResource = onOpenResource,
                    onRetry = viewModel::loadActiveMode,
                )
            } else {
                LibraryContent(
                    state = state,
                    user = user,
                    onKeywordChange = viewModel::onKeywordChange,
                    onSelectSemester = viewModel::selectSemester,
                    onSelectTeacherTab = viewModel::setTeacherSubTab,
                    onSelectCourse = viewModel::selectCourse,
                    onSelectResourceType = viewModel::setFilterType,
                    onOpenFilterSheet = { viewModel.setFilterSheetVisible(true) },
                    onOpenTeacherCourseLinker = { viewModel.setTeacherCourseLinkerVisible(true) },
                    onProfileClick = onProfileClick,
                    onOpenResource = onOpenResource,
                    onRetry = viewModel::loadActiveMode,
                )
            }

            // Bottom Sheets
            if (state.isFilterSheetVisible) {
                FilterBottomSheet(
                    roleMode = state.roleMode,
                    selectedType = state.selectedType,
                    sort = state.sort,
                    includeOtherColleges = state.includeOtherColleges,
                    onSelectType = viewModel::setFilterType,
                    onSelectSort = viewModel::setFilterSort,
                    onToggleOtherColleges = viewModel::toggleOtherColleges,
                    onReset = viewModel::resetFilters,
                    onApply = viewModel::applyFilters,
                    onDismiss = { viewModel.setFilterSheetVisible(false) },
                )
            }

            if (state.isManageCategoriesVisible && state.selectedCourse != null) {
                ManageCategoriesBottomSheet(
                    course = state.selectedCourse!!,
                    isActionLoading = state.isActionLoading,
                    onCreateCategory = viewModel::createCategory,
                    onRenameCategory = viewModel::renameCategory,
                    onDeleteCategory = viewModel::deleteCategory,
                    onDismiss = { viewModel.setManageCategoriesVisible(false) },
                )
            }

            if (state.isTeacherCourseLinkerVisible) {
                TeacherCourseLinkerBottomSheet(
                    catalogCourses = state.catalogCoursesForTeacher,
                    linkedCourses = state.teacherCourses,
                    isActionLoading = state.isActionLoading,
                    onToggleLink = viewModel::toggleTeacherCourseLink,
                    onDismiss = { viewModel.setTeacherCourseLinkerVisible(false) },
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LibraryContent(
    state: LibraryUiState,
    user: MeResponse?,
    onKeywordChange: (String) -> Unit,
    onSelectSemester: (Int) -> Unit,
    onSelectTeacherTab: (TeacherLibrarySubTab) -> Unit,
    onSelectCourse: (SemesterCourseItem) -> Unit,
    onSelectResourceType: (ResourceType?) -> Unit = {},
    onOpenFilterSheet: () -> Unit,
    onOpenTeacherCourseLinker: () -> Unit,
    onProfileClick: () -> Unit,
    onOpenResource: (String) -> Unit,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
    showTopBar: Boolean = false,
) {
    val isGuest = state.roleMode == LibraryRoleMode.GUEST
    val isTeacher = state.roleMode == LibraryRoleMode.TEACHER
    val isAdmin = state.roleMode == LibraryRoleMode.ADMIN

    Column(modifier = modifier.fillMaxSize()) {
        if (showTopBar) {
            NoteKoiTopAppBar(
                title = "Library",
                isGuest = isGuest,
                userInitials = user?.name?.take(2)?.uppercase() ?: "NK",
                onProfileOrSignInClick = onProfileClick,
            )
        }

        // Teacher Sub Tabs (M3 PrimaryTabRow: My courses | Platform)
        if (isTeacher) {
            PrimaryTabRow(
                selectedTabIndex = if (state.teacherSubTab == TeacherLibrarySubTab.MY_COURSES) 0 else 1,
                containerColor = MaterialTheme.colorScheme.surface,
                contentColor = MaterialTheme.colorScheme.primary,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Tab(
                    selected = state.teacherSubTab == TeacherLibrarySubTab.MY_COURSES,
                    onClick = { onSelectTeacherTab(TeacherLibrarySubTab.MY_COURSES) },
                    text = { Text("My courses", style = MaterialTheme.typography.titleSmall) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                )
                Tab(
                    selected = state.teacherSubTab == TeacherLibrarySubTab.PLATFORM,
                    onClick = { onSelectTeacherTab(TeacherLibrarySubTab.PLATFORM) },
                    text = { Text("Platform", style = MaterialTheme.typography.titleSmall) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                )
            }
        }

        // Search + Filter Row (48dp min targets)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedTextField(
                value = state.keyword,
                onValueChange = onKeywordChange,
                placeholder = {
                    Text(
                        when {
                            isGuest -> "Search public resources..."
                            isAdmin -> if (state.isPlatformAdmin) "Search global directory..." else "Search Platform resources..."
                            isTeacher && state.teacherSubTab == TeacherLibrarySubTab.PLATFORM -> "Search Platform resources..."
                            else -> "Search courses, notes, slides..."
                        },
                        style = MaterialTheme.typography.bodyMedium,
                    )
                },
                leadingIcon = {
                    Icon(
                        Icons.Outlined.Search,
                        contentDescription = "Search",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                },
                trailingIcon = {
                    if (state.keyword.isNotEmpty()) {
                        IconButton(
                            onClick = { onKeywordChange("") },
                            modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                        ) {
                            Icon(Icons.Outlined.Close, contentDescription = "Clear search")
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(999.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainer,
                    focusedBorderColor = MaterialTheme.colorScheme.primary,
                    unfocusedBorderColor = Color.Transparent,
                ),
                textStyle = MaterialTheme.typography.bodyMedium,
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 48.dp),
            )

            IconButton(
                onClick = onOpenFilterSheet,
                colors = IconButtonDefaults.filledIconButtonColors(
                    containerColor = MaterialTheme.colorScheme.surfaceContainerHigh,
                    contentColor = MaterialTheme.colorScheme.onSurface,
                ),
                modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
            ) {
                Icon(Icons.Outlined.Tune, contentDescription = "Filter options")
            }
        }

        // Guest ResourceType Filter Chips
        if (isGuest) {
            val resourceTypes = listOf(
                null to "All",
                ResourceType.NOTES to "Notes",
                ResourceType.SLIDES to "Slides",
                ResourceType.ASSIGNMENT to "Assignment",
                ResourceType.QUESTION_BANK to "Question Bank",
                ResourceType.BOOK to "Book",
            )
            Row(
                modifier = Modifier
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                resourceTypes.forEach { (type, label) ->
                    val active = state.selectedType == type
                    FilterChip(
                        selected = active,
                        onClick = { onSelectResourceType(type) },
                        label = {
                            Text(
                                label,
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            )
                        },
                        leadingIcon = if (active) {
                            { Icon(Icons.Outlined.Check, contentDescription = null, modifier = Modifier.size(18.dp)) }
                        } else null,
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.secondaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onSecondaryContainer,
                            containerColor = Color.Transparent,
                            labelColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        ),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    )
                }
            }
        }

        // Student / CR Semester Chips
        if (state.roleMode == LibraryRoleMode.STUDENT) {
            val semChips = (1..8).map { it } + listOf(0)
            Row(
                modifier = Modifier
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                semChips.forEach { num ->
                    val active = state.selectedSemesterNumber == num
                    val label = if (num == 0) "All files" else "Sem $num"
                    FilterChip(
                        selected = active,
                        onClick = { onSelectSemester(num) },
                        label = {
                            Text(
                                label,
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            )
                        },
                        leadingIcon = if (active) {
                            { Icon(Icons.Outlined.Check, contentDescription = null, modifier = Modifier.size(18.dp)) }
                        } else null,
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.secondaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onSecondaryContainer,
                            containerColor = Color.Transparent,
                            labelColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        ),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    )
                }
            }
        }

        // Scope description banner / notice
        when {
            isGuest -> {
                Text(
                    text = "Showing public Platform resources • Sign in for your college & batch notes",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp),
                )
            }
            isAdmin -> {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = if (state.isPlatformAdmin) {
                            "Global Directory across all colleges. Open any resource to inspect or apply logged Platform Admin overrides."
                        } else {
                            "College files are inspected inside Review resolutions; Private files remain hidden."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(14.dp),
                    )
                }
            }
            isTeacher && state.teacherSubTab == TeacherLibrarySubTab.MY_COURSES -> {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "Teacher privacy: you see only your own uploads and Platform files.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.weight(1f).padding(end = 8.dp),
                        )
                        Button(
                            onClick = onOpenTeacherCourseLinker,
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.primaryContainer,
                                contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            ),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        ) {
                            Text(
                                "Manage",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            )
                        }
                    }
                }
            }
        }

        // Main Feed / List content
        when {
            state.isLoading -> NoteKoiLoadingState("Loading library...")
            state.errorMessage != null && state.items.isEmpty() && state.selectedSemesterDetail == null && state.teacherCourses.isEmpty() -> {
                NoteKoiErrorState(message = state.errorMessage, onRetry = onRetry)
            }
            // Student course list view (when a semester is selected and search is empty)
            state.roleMode == LibraryRoleMode.STUDENT && state.selectedSemesterNumber != 0 && state.keyword.isEmpty() -> {
                val courses = state.selectedSemesterDetail?.courses.orEmpty()
                if (courses.isEmpty() && !state.isLoading) {
                    NoteKoiEmptyState(
                        title = "No catalog courses",
                        description = "No courses configured for Semester ${state.selectedSemesterNumber}.",
                        icon = Icons.Outlined.School,
                        actionLabel = "Refresh",
                        onAction = onRetry,
                    )
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        item {
                            Text(
                                text = "Semester ${state.selectedSemesterNumber} courses • Tap a course for categories & files",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(bottom = 4.dp),
                            )
                        }
                        items(courses, key = { it.id }) { course ->
                            NoteKoiCourseCard(
                                codeLabel = course.department ?: "COURSE",
                                title = course.displayName(),
                                subtitle = course.teacherNames.joinToString(", ").ifEmpty {
                                    course.categories.joinToString(" · ") { it.name }
                                },
                                fileCount = course.fileCount,
                                onClick = { onSelectCourse(course) },
                            )
                        }
                    }
                }
            }
            // Teacher My Courses view
            isTeacher && state.teacherSubTab == TeacherLibrarySubTab.MY_COURSES -> {
                if (state.teacherCourses.isEmpty() && !state.isLoading) {
                    NoteKoiEmptyState(
                        title = "No courses linked",
                        description = "Link catalog courses you teach so your slides stay organized.",
                        icon = Icons.Outlined.School,
                        actionLabel = "Link courses",
                        onAction = onOpenTeacherCourseLinker,
                    )
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        items(state.teacherCourses, key = { it.id }) { course ->
                            NoteKoiCourseCard(
                                codeLabel = course.department ?: "COURSE",
                                title = course.displayName(),
                                subtitle = course.teacherNames.joinToString(", ").ifEmpty {
                                    course.categories.joinToString(" · ") { it.name }
                                },
                                fileCount = course.fileCount,
                                onClick = { onSelectCourse(course) },
                            )
                        }
                    }
                }
            }
            // Global / Search / Platform / All Files resource list
            state.items.isEmpty() && !state.isLoading -> {
                NoteKoiEmptyState(
                    title = if (state.keyword.isNotEmpty()) "No matching resources" else "No resources found",
                    description = "Try adjusting your search query or reset your filters.",
                    icon = Icons.Outlined.Description,
                    actionLabel = "Refresh",
                    onAction = onRetry,
                )
            }
            else -> {
                LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    if (state.roleMode == LibraryRoleMode.STUDENT && state.selectedSemesterNumber == 0) {
                        item {
                            Text(
                                text = "${state.items.size} resources • Other colleges: ${if (state.includeOtherColleges) "Included" else "Off"}",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(bottom = 4.dp),
                            )
                        }
                    }
                    items(state.items, key = { it.id }) { item ->
                        LibraryResourceItemCard(item = item, onClick = { onOpenResource(item.id) })
                    }
                }
            }
        }
    }
}

@Composable
fun CourseDetailContent(
    course: SemesterCourseItem,
    selectedCategory: CategoryItem?,
    resources: List<ResourceListItem>,
    isLoading: Boolean,
    errorMessage: String?,
    isCr: Boolean,
    onBack: () -> Unit,
    onSelectCategory: (CategoryItem?) -> Unit,
    onOpenManageCategories: () -> Unit,
    onOpenResource: (String) -> Unit,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val systemSlidesCategory = remember {
        CategoryItem(id = null, name = "Sir's slides", isSystem = true)
    }

    Column(modifier = modifier.fillMaxSize()) {
        // Course Top Bar with Back Navigation
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(
                onClick = onBack,
                modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
            ) {
                Icon(
                    Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = "Back to courses",
                    tint = MaterialTheme.colorScheme.onSurface,
                )
            }

            Surface(
                shape = RoundedCornerShape(8.dp),
                color = MaterialTheme.colorScheme.primaryContainer,
                modifier = Modifier.padding(end = 8.dp),
            ) {
                Text(
                    text = course.department ?: "COURSE",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                )
            }

            Text(
                text = course.displayName(),
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )

            if (isCr) {
                TextButton(
                    onClick = onOpenManageCategories,
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(
                        Icons.Outlined.Edit,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(Modifier.width(4.dp))
                    Text("Manage")
                }
            }
        }

        // Subtitle / Teacher info
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp)) {
            val teachers = course.teacherNames.joinToString(", ")
            if (teachers.isNotEmpty()) {
                Text(
                    text = teachers,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        // Category Filter Chips (48dp height minimum)
        Row(
            modifier = Modifier
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // "All" chip
            FilterChip(
                selected = selectedCategory == null,
                onClick = { onSelectCategory(null) },
                label = { Text("All", style = MaterialTheme.typography.labelLarge) },
                shape = RoundedCornerShape(12.dp),
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                    selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                ),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            )

            // Virtual System "Sir's slides" chip
            val isSlidesSelected = selectedCategory?.isSystem == true
            FilterChip(
                selected = isSlidesSelected,
                onClick = { onSelectCategory(systemSlidesCategory) },
                label = { Text("Sir's slides", style = MaterialTheme.typography.labelLarge) },
                leadingIcon = {
                    Icon(
                        Icons.Outlined.School,
                        contentDescription = "System category",
                        modifier = Modifier.size(17.dp),
                    )
                },
                shape = RoundedCornerShape(12.dp),
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                    selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                ),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            )

            // CR custom categories
            course.categories.forEach { cat ->
                val isSelected = selectedCategory?.id == cat.id && selectedCategory?.isSystem != true
                FilterChip(
                    selected = isSelected,
                    onClick = { onSelectCategory(cat) },
                    label = { Text(cat.name, style = MaterialTheme.typography.labelLarge) },
                    shape = RoundedCornerShape(12.dp),
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                        selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    ),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                )
            }
        }

        // CR Manage Category hint bar
        if (isCr) {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 4.dp)
                    .clickable(onClick = onOpenManageCategories),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            Icons.Outlined.Edit,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp),
                        )
                        Text(
                            text = "Manage college categories",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        )
                    }
                    Text(
                        text = "Edit",
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary,
                    )
                }
            }
        }

        // Course Resource Feed
        when {
            isLoading -> NoteKoiLoadingState("Loading files in ${course.displayName()}...")
            errorMessage != null && resources.isEmpty() -> NoteKoiErrorState(errorMessage, onRetry = onRetry)
            resources.isEmpty() -> {
                val catLabel = selectedCategory?.name ?: "this course"
                NoteKoiEmptyState(
                    title = "No files in \"$catLabel\"",
                    description = "Be the first to share study material for this category or view all files.",
                    icon = Icons.Outlined.Description,
                    actionLabel = if (selectedCategory != null) "Show all files" else "Refresh",
                    onAction = {
                        if (selectedCategory != null) onSelectCategory(null) else onRetry()
                    },
                )
            }
            else -> {
                LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(resources, key = { it.id }) { item ->
                        LibraryResourceItemCard(item = item, onClick = { onOpenResource(item.id) })
                    }
                }
            }
        }
    }
}

@Composable
fun LibraryResourceItemCard(
    item: ResourceListItem,
    onClick: () -> Unit,
) {
    val badge = when (item.mimeType) {
        "application/pdf" -> "PDF"
        "image/png", "image/jpeg" -> "IMG"
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> "DOCX"
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" -> "PPTX"
        else -> item.resourceType.take(4)
    }
    val sizeText = item.sizeBytes?.let { bytes ->
        val mb = bytes / (1024.0 * 1024.0)
        if (mb >= 1.0) String.format("%.1f MB", mb) else "${(bytes / 1024).coerceAtLeast(1)} KB"
    } ?: ""
    val versionText = item.versionNo?.let { "v$it" } ?: "v1"
    val monoMeta = if (sizeText.isNotEmpty()) "$versionText · $sizeText" else versionText

    NoteKoiResourceCard(
        title = item.title,
        courseName = item.course.name,
        uploaderName = item.uploader.name,
        fileTypeBadge = badge,
        monoMeta = monoMeta,
        isProtected = item.isProtected,
        onClick = onClick,
    )
}

// ---------------------------------------------------------------------------
// Bottom Sheets
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FilterBottomSheet(
    roleMode: LibraryRoleMode,
    selectedType: ResourceType?,
    sort: String,
    includeOtherColleges: Boolean,
    onSelectType: (ResourceType?) -> Unit,
    onSelectSort: (String) -> Unit,
    onToggleOtherColleges: () -> Unit,
    onReset: () -> Unit,
    onApply: () -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "Filter library",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                )
                TextButton(
                    onClick = {
                        onReset()
                        onDismiss()
                    },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Reset", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold))
                }
            }

            // Resource Type selection
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Resource type", style = MaterialTheme.typography.titleSmall)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(
                        selected = selectedType == null,
                        onClick = { onSelectType(null) },
                        label = { Text("All") },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    )
                    ResourceType.entries.forEach { type ->
                        FilterChip(
                            selected = selectedType == type,
                            onClick = { onSelectType(type) },
                            label = { Text(type.label) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
            }

            // Sort options
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Sort by", style = MaterialTheme.typography.titleSmall)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf("newest" to "Newest", "oldest" to "Oldest", "title" to "Title (A–Z)").forEach { (key, label) ->
                        FilterChip(
                            selected = sort == key,
                            onClick = { onSelectSort(key) },
                            label = { Text(label) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        )
                    }
                }
            }

            // Student: Cross-college toggle
            if (roleMode == LibraryRoleMode.STUDENT) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surfaceContainer,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(
                                "Include other colleges",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                            )
                            Text(
                                "Discover notes & slides from verified students across all institutions",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Switch(
                            checked = includeOtherColleges,
                            onCheckedChange = { onToggleOtherColleges() },
                            modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                        )
                    }
                }
            }

            Button(
                onClick = onApply,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 50.dp),
            ) {
                Text("Apply filters", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ManageCategoriesBottomSheet(
    course: SemesterCourseItem,
    isActionLoading: Boolean,
    onCreateCategory: (String) -> Unit,
    onRenameCategory: (String, String) -> Unit,
    onDeleteCategory: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var newCatName by remember { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Column {
                Text("Manage categories", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold))
                Text(
                    "${course.displayName()} • College-scoped",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            // Add New Category Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = newCatName,
                    onValueChange = { newCatName = it },
                    placeholder = { Text("New category (e.g., Final Prep)") },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                )
                Button(
                    onClick = {
                        onCreateCategory(newCatName)
                        newCatName = ""
                    },
                    enabled = newCatName.isNotBlank() && !isActionLoading,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Add")
                }
            }

            // Categories List
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp),
            ) {
                // System virtual category
                item {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surfaceContainer,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Icon(
                                Icons.Outlined.Lock,
                                contentDescription = "System category locked",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(20.dp),
                            )
                            Text(
                                "Sir's slides",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                                modifier = Modifier.weight(1f),
                            )
                            Text(
                                "System",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }

                // Custom categories
                items(course.categories, key = { it.id ?: it.name }) { cat ->
                    val catId = cat.id
                    if (catId != null) {
                        var editName by remember(cat.name) { mutableStateOf(cat.name) }
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = MaterialTheme.colorScheme.surfaceContainer,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                OutlinedTextField(
                                    value = editName,
                                    onValueChange = {
                                        editName = it
                                        onRenameCategory(catId, it)
                                    },
                                    singleLine = true,
                                    shape = RoundedCornerShape(12.dp),
                                    textStyle = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 44.dp),
                                )
                                IconButton(
                                    onClick = { onDeleteCategory(catId) },
                                    enabled = !isActionLoading,
                                    modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                                ) {
                                    Icon(
                                        Icons.Outlined.DeleteOutline,
                                        contentDescription = "Delete category",
                                        tint = MaterialTheme.colorScheme.error,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Button(
                onClick = onDismiss,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = 50.dp),
            ) {
                Text("Done")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeacherCourseLinkerBottomSheet(
    catalogCourses: List<SemesterCourseItem>,
    linkedCourses: List<SemesterCourseItem>,
    isActionLoading: Boolean,
    onToggleLink: (SemesterCourseItem) -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Column {
                Text("Manage linked courses", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold))
                Text(
                    "Tap a catalog course to link or unlink yourself.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth().heightIn(max = 340.dp),
            ) {
                items(catalogCourses, key = { it.id }) { course ->
                    val isLinked = linkedCourses.any { it.id == course.id }
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = if (isLinked) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainer,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Text(
                                    course.department ?: "COURSE",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = if (isLinked) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.primary,
                                )
                                Text(
                                    course.displayName(),
                                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Button(
                                onClick = { onToggleLink(course) },
                                enabled = !isActionLoading,
                                shape = RoundedCornerShape(999.dp),
                                colors = if (isLinked) {
                                    ButtonDefaults.buttonColors(
                                        containerColor = MaterialTheme.colorScheme.primary,
                                        contentColor = MaterialTheme.colorScheme.onPrimary,
                                    )
                                } else {
                                    ButtonDefaults.outlinedButtonColors()
                                },
                                modifier = Modifier.defaultMinSize(minHeight = 44.dp),
                            ) {
                                Text(if (isLinked) "Linked" else "Link")
                            }
                        }
                    }
                }
            }

            Button(
                onClick = onDismiss,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = 50.dp),
            ) {
                Text("Done")
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Android Studio Previews
// ---------------------------------------------------------------------------

private val previewSampleCourses = listOf(
    SemesterCourseItem(
        id = "c1",
        courseId = "c1",
        name = "Design & Analysis of Algorithms",
        department = "CSE-3101",
        fileCount = 14,
        teacherNames = listOf("Dr. Mahmudul Hasan"),
        categories = listOf(
            CategoryItem(id = "cat1", name = "Midterm"),
            CategoryItem(id = "cat2", name = "Lab Manuals"),
        ),
    ),
    SemesterCourseItem(
        id = "c2",
        courseId = "c2",
        name = "Operating Systems",
        department = "CSE-3103",
        fileCount = 9,
        teacherNames = listOf("Prof. Tanvir Hossain"),
        categories = listOf(
            CategoryItem(id = "cat3", name = "Midterm"),
        ),
    ),
)

private val previewSampleResources = listOf(
    ResourceListItem(
        id = "r1",
        title = "Graph Algorithms — Sir's Slides",
        resourceType = "SLIDES",
        audience = AudienceType.PLATFORM,
        state = ResourceState.APPROVED,
        uploaderType = UploaderType.TEACHER,
        collegeId = "c1",
        createdAt = "2026-11-29T10:00:00Z",
        updatedAt = "2026-11-29T10:00:00Z",
        uploader = EntityRef("u1", "Dr. Mahmudul Hasan"),
        department = EntityRef("d1", "CSE"),
        course = EntityRef("c1", "CSE-3101"),
        mimeType = "application/pdf",
        sizeBytes = 4404019,
        versionNo = 2,
        isProtected = false,
    ),
    ResourceListItem(
        id = "r2",
        title = "Algorithms Midterm Formula Sheet",
        resourceType = "NOTES",
        audience = AudienceType.COLLEGE,
        state = ResourceState.APPROVED,
        uploaderType = UploaderType.STUDENT,
        collegeId = "c1",
        createdAt = "2026-11-29T10:00:00Z",
        updatedAt = "2026-11-29T10:00:00Z",
        uploader = EntityRef("u2", "Tanvir Ahmed"),
        department = EntityRef("d1", "CSE"),
        course = EntityRef("c1", "CSE-3101"),
        mimeType = "application/pdf",
        sizeBytes = 1887436,
        versionNo = 1,
        isProtected = true,
    ),
)

private val previewStudentUser = MeResponse(
    id = "u2",
    name = "Tanvir Ahmed",
    email = "tanvir@notekoi.com",
    type = UserType.STUDENT,
    accountStatus = AccountStatus.ACTIVE,
    profile = UserProfileView(
        kind = "student",
        id = "p2",
        college = EntityRef("c1", "Rajshahi College"),
        department = EntityRef("d1", "Computer Science"),
        verificationStatus = ProfileVerificationStatus.ACTIVE,
    ),
)

private val previewTeacherUser = MeResponse(
    id = "u1",
    name = "Dr. Mahmudul Hasan",
    email = "hasan@notekoi.com",
    type = UserType.TEACHER,
    accountStatus = AccountStatus.ACTIVE,
    profile = UserProfileView(
        kind = "teacher",
        id = "p1",
        college = EntityRef("c1", "Rajshahi College"),
        departments = listOf(EntityRef("d1", "Computer Science")),
        verificationStatus = ProfileVerificationStatus.ACTIVE,
    ),
)

@Preview(name = "Library - Student Light (Warm Paper)", showBackground = true)
@Composable
fun LibraryStudentLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        LibraryContent(
            state = LibraryUiState(
                roleMode = LibraryRoleMode.STUDENT,
                selectedSemesterNumber = 5,
                selectedSemesterDetail = SemesterDetailResponse("s5", 5, "Semester 5", previewSampleCourses),
            ),
            user = previewStudentUser,
            onKeywordChange = {},
            onSelectSemester = {},
            onSelectTeacherTab = {},
            onSelectCourse = {},
            onOpenFilterSheet = {},
            onOpenTeacherCourseLinker = {},
            onProfileClick = {},
            onOpenResource = {},
            onRetry = {},
            showTopBar = true,
        )
    }
}

@Preview(name = "Course Detail - CR Light (With Categories & Manage)", showBackground = true)
@Composable
fun CourseDetailCrLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        CourseDetailContent(
            course = previewSampleCourses[0],
            selectedCategory = null,
            resources = previewSampleResources,
            isLoading = false,
            errorMessage = null,
            isCr = true,
            onBack = {},
            onSelectCategory = {},
            onOpenManageCategories = {},
            onOpenResource = {},
            onRetry = {},
        )
    }
}

@Preview(name = "Library - Teacher Dark (Pine Charcoal)", showBackground = true)
@Composable
fun LibraryTeacherDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        LibraryContent(
            state = LibraryUiState(
                roleMode = LibraryRoleMode.TEACHER,
                teacherSubTab = TeacherLibrarySubTab.MY_COURSES,
                teacherCourses = previewSampleCourses,
            ),
            user = previewTeacherUser,
            onKeywordChange = {},
            onSelectSemester = {},
            onSelectTeacherTab = {},
            onSelectCourse = {},
            onOpenFilterSheet = {},
            onOpenTeacherCourseLinker = {},
            onProfileClick = {},
            onOpenResource = {},
            onRetry = {},
            showTopBar = true,
        )
    }
}

@Preview(name = "Library - Guest Light (Warm Paper)", showBackground = true)
@Composable
fun LibraryGuestLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        LibraryContent(
            state = LibraryUiState(
                roleMode = LibraryRoleMode.GUEST,
                items = previewSampleResources,
            ),
            user = null,
            onKeywordChange = {},
            onSelectSemester = {},
            onSelectTeacherTab = {},
            onSelectCourse = {},
            onOpenFilterSheet = {},
            onOpenTeacherCourseLinker = {},
            onProfileClick = {},
            onOpenResource = {},
            onRetry = {},
            showTopBar = true,
        )
    }
}
