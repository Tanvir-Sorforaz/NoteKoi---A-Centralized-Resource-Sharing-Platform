package com.notekoi.feature.myspace

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.DriveFileMove
import androidx.compose.material.icons.automirrored.outlined.MenuBook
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
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.notekoi.core.database.DownloadedFileEntity
import com.notekoi.core.model.AudienceType
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.FolderItem
import com.notekoi.core.model.PromotionRequestItem
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceState
import com.notekoi.core.model.UploaderType
import com.notekoi.core.ui.components.*
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import com.notekoi.core.ui.theme.noteKoiCardContainerColor

private const val UNASSIGNED_FOLDER_ID = "__UNASSIGNED__"

// ---------------------------------------------------------------------------
// Stateful My Space Screen
// ---------------------------------------------------------------------------

@Composable
fun MySpaceScreen(
    initialTab: Int = 0,
    onOpenResource: (String) -> Unit,
    onOpenOfflineFile: (DownloadedFileEntity) -> Unit,
    onUploadClick: () -> Unit,
    onOpenUploadNewVersion: (String) -> Unit = {},
    viewModel: MySpaceViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val savedOffline by viewModel.savedOffline.collectAsStateWithLifecycle()
    var selectedTab by remember(initialTab) { mutableIntStateOf(initialTab) }
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(Unit) {
        viewModel.loadAll()
    }

    LaunchedEffect(state.errorMessage, state.successMessage) {
        val message = state.successMessage ?: state.errorMessage
        if (!message.isNullOrBlank()) {
            snackbarHostState.showSnackbar(message)
            viewModel.clearMessages()
        }
    }

    val allFolders = remember(state.folders, state.flatFolders) {
        if (state.flatFolders.isNotEmpty()) state.flatFolders else flattenFolderTree(state.folders)
    }
    val folderPaths = remember(state.folderPaths, allFolders) {
        if (state.folderPaths.isNotEmpty()) state.folderPaths else buildFolderPathMap(allFolders)
    }

    // Dialogs & Sheets
    if (state.isNewFolderDialogOpen) {
        var folderName by remember { mutableStateOf("") }
        val isSubfolder = state.activeFolderId != null
        AlertDialog(
            onDismissRequest = { viewModel.openNewFolderDialog(false) },
            title = {
                Text(
                    text = if (isSubfolder) "New Subfolder" else "New Personal Folder",
                    style = MaterialTheme.typography.titleLarge,
                )
            },
            text = {
                OutlinedTextField(
                    value = folderName,
                    onValueChange = { folderName = it },
                    label = { Text(if (isSubfolder) "Subfolder name" else "Folder name") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            confirmButton = {
                Button(
                    onClick = { viewModel.createFolder(folderName) },
                    enabled = folderName.isNotBlank(),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Create")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { viewModel.openNewFolderDialog(false) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    if (state.editingFolder != null) {
        val folder = state.editingFolder!!
        var renameText by remember(folder) { mutableStateOf(folder.name) }
        AlertDialog(
            onDismissRequest = { viewModel.openEditFolder(null) },
            title = { Text("Rename Folder", style = MaterialTheme.typography.titleLarge) },
            text = {
                OutlinedTextField(
                    value = renameText,
                    onValueChange = { renameText = it },
                    label = { Text("New folder name") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            confirmButton = {
                Button(
                    onClick = { viewModel.updateFolder(folder.id, renameText) },
                    enabled = renameText.isNotBlank(),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Rename")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { viewModel.openEditFolder(null) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    if (state.deletingFolderId != null) {
        val folderId = state.deletingFolderId!!
        val folder = allFolders.find { it.id == folderId }
        AlertDialog(
            onDismissRequest = { viewModel.openDeleteFolderDialog(null) },
            title = { Text("Delete Folder", style = MaterialTheme.typography.titleLarge) },
            text = {
                Text(
                    text = "Are you sure you want to delete '${folder?.name ?: "this folder"}'? Uploads in this folder will not be deleted; they will simply become unassigned.",
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = {
                Button(
                    onClick = { viewModel.deleteFolder(folderId) },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError,
                    ),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Delete")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { viewModel.openDeleteFolderDialog(null) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    if (state.isFolderPickerOpen && state.movingResourceId != null) {
        val movingResource = state.uploads.find { it.id == state.movingResourceId }
            ?: state.activeFolderResources.find { it.id == state.movingResourceId }
        FolderPickerBottomSheet(
            folders = allFolders,
            folderPaths = folderPaths,
            selectedFolderId = movingResource?.folderId,
            onSelectFolder = { targetFolderId ->
                viewModel.moveResourceToFolder(state.movingResourceId!!, targetFolderId)
            },
            onDismiss = { viewModel.openMoveFolder(null) },
        )
    }

    if (state.isBulkShareSheetOpen && state.isTeacher) {
        BulkShareBottomSheet(
            availableSessions = state.availableSessions,
            selectedCount = state.selectedUploadIds.size,
            onShare = { sessionIds -> viewModel.bulkShare(sessionIds) },
            onDismiss = viewModel::closeBulkShareSheet,
        )
    }

    if (state.isPromotionSheetOpen && state.isTeacher) {
        TeacherPromotionRequestsSheet(
            requests = state.pendingPromotionRequests,
            onApprove = { reqId -> viewModel.approvePromotionRequest(reqId) },
            onDismissRequest = { reqId, reason -> viewModel.dismissPromotionRequest(reqId, reason) },
            onDismiss = viewModel::closePromotionSheet,
        )
    }

    val activeFolder = allFolders.find { it.id == state.activeFolderId }

    Box(modifier = Modifier.fillMaxSize()) {
        if (activeFolder != null) {
            BackHandler {
                viewModel.openFolder(activeFolder.parentId)
            }

            val breadcrumb = remember(activeFolder.id, allFolders) {
                folderBreadcrumbTrail(activeFolder.id, allFolders)
            }
            val childFolders = remember(activeFolder.id, allFolders) {
                val fromFlat = allFolders.filter { it.parentId == activeFolder.id }
                if (fromFlat.isNotEmpty()) fromFlat else activeFolder.children
            }

            FolderDetailContent(
                folder = activeFolder,
                breadcrumb = breadcrumb,
                childFolders = childFolders,
                linkedUploads = state.activeFolderResources,
                currentCollegeId = state.currentCollegeId,
                isLoading = state.isLoadingFolderResources,
                isRefreshing = state.isRefreshing,
                errorMessage = state.folderResourcesError,
                onBack = { viewModel.openFolder(activeFolder.parentId) },
                onSelectBreadcrumbFolder = { folderId -> viewModel.openFolder(folderId) },
                onOpenSubfolder = { folderId -> viewModel.openFolder(folderId) },
                onCreateSubfolder = { viewModel.openNewFolderDialog(true) },
                onEditFolder = viewModel::openEditFolder,
                onDeleteFolder = viewModel::openDeleteFolderDialog,
                onRefresh = viewModel::refreshActiveFolder,
                onOpenResource = onOpenResource,
                onUnlinkResource = { resId -> viewModel.moveResourceToFolder(resId, null) },
                onUploadToFolder = onUploadClick,
            )
        } else {
            MySpaceContent(
                state = state,
                savedOffline = savedOffline,
                selectedTab = selectedTab,
                onTabSelect = { selectedTab = it },
                onStatusFilterSelect = viewModel::setStatusFilter,
                onToggleTeacherBulkMode = viewModel::toggleTeacherBulkMode,
                onToggleUploadSelect = viewModel::toggleUploadSelection,
                onOpenBulkShare = viewModel::openBulkShareSheet,
                onOpenResource = onOpenResource,
                onOpenUploadNewVersion = onOpenUploadNewVersion,
                onOpenMoveFolder = viewModel::openMoveFolder,
                onOpenFolder = viewModel::openFolder,
                onOpenNewFolder = { viewModel.openNewFolderDialog(true) },
                onOpenEditFolder = viewModel::openEditFolder,
                onOpenDeleteFolder = viewModel::openDeleteFolderDialog,
                onOpenOfflineFile = onOpenOfflineFile,
                onRemoveOffline = viewModel::removeOffline,
                onUploadClick = onUploadClick,
                onBrowseLibraryClick = { selectedTab = 0 },
                onOpenPromotionSheet = viewModel::openPromotionSheet,
                onRefresh = viewModel::refreshAll,
                onLoadMoreUploads = viewModel::loadNextUploadsPage,
            )
        }

        SnackbarHost(
            hostState = snackbarHostState,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(bottom = 12.dp),
        )
    }
}

// ---------------------------------------------------------------------------
// Stateless My Space Content
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MySpaceContent(
    state: MySpaceUiState,
    savedOffline: List<DownloadedFileEntity>,
    selectedTab: Int,
    onTabSelect: (Int) -> Unit,
    onStatusFilterSelect: (String) -> Unit,
    onToggleTeacherBulkMode: () -> Unit,
    onToggleUploadSelect: (String) -> Unit,
    onOpenBulkShare: () -> Unit,
    onOpenResource: (String) -> Unit,
    onOpenUploadNewVersion: (String) -> Unit,
    onOpenMoveFolder: (String) -> Unit,
    onOpenFolder: (String) -> Unit,
    onOpenNewFolder: () -> Unit,
    onOpenEditFolder: (FolderItem) -> Unit,
    onOpenDeleteFolder: (String) -> Unit,
    onOpenOfflineFile: (DownloadedFileEntity) -> Unit,
    onRemoveOffline: (String) -> Unit,
    onUploadClick: () -> Unit,
    onBrowseLibraryClick: () -> Unit,
    onOpenPromotionSheet: () -> Unit = {},
    onRefresh: () -> Unit = {},
    onLoadMoreUploads: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val allFolders = remember(state.folders, state.flatFolders) {
        if (state.flatFolders.isNotEmpty()) state.flatFolders else flattenFolderTree(state.folders)
    }
    val folderPaths = remember(state.folderPaths, allFolders) {
        if (state.folderPaths.isNotEmpty()) state.folderPaths else buildFolderPathMap(allFolders)
    }
    val rootFolders = remember(state.folders) {
        state.folders.filter { it.parentId == null }.ifEmpty { state.folders }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            if (state.isTeacher && state.teacherBulkMode && selectedTab == 0) {
                Surface(
                    color = MaterialTheme.colorScheme.surfaceContainerHigh,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    tonalElevation = 4.dp,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "${state.selectedUploadIds.size} selected",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        )
                        Button(
                            onClick = onOpenBulkShare,
                            enabled = state.selectedUploadIds.isNotEmpty(),
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.primary,
                                contentColor = MaterialTheme.colorScheme.onPrimary,
                            ),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        ) {
                            Text(
                                text = "Share to batches",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            )
                        }
                    }
                }
            }
        },
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            // M3 Primary Tab Row: Uploads | Folders | Saved offline
            PrimaryTabRow(
                selectedTabIndex = selectedTab,
                containerColor = MaterialTheme.colorScheme.surface,
                contentColor = MaterialTheme.colorScheme.primary,
                divider = { HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant) },
            ) {
                Tab(
                    selected = selectedTab == 0,
                    onClick = { onTabSelect(0) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    text = {
                        Text(
                            text = "Uploads",
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontWeight = if (selectedTab == 0) FontWeight.Bold else FontWeight.Medium,
                            ),
                        )
                    },
                )
                Tab(
                    selected = selectedTab == 1,
                    onClick = { onTabSelect(1) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    text = {
                        Text(
                            text = "Folders",
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontWeight = if (selectedTab == 1) FontWeight.Bold else FontWeight.Medium,
                            ),
                        )
                    },
                )
                Tab(
                    selected = selectedTab == 2,
                    onClick = { onTabSelect(2) },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    text = {
                        Text(
                            text = "Saved offline",
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontWeight = if (selectedTab == 2) FontWeight.Bold else FontWeight.Medium,
                            ),
                        )
                    },
                )
            }

            // Tab Content
            when (selectedTab) {
                0 -> UploadsTabContent(
                    uploads = state.uploads,
                    allFolders = allFolders,
                    folderPaths = folderPaths,
                    currentCollegeId = state.currentCollegeId,
                    selectedStatus = state.selectedStatusFilter,
                    isTeacher = state.isTeacher,
                    teacherBulkMode = state.teacherBulkMode,
                    selectedUploadIds = state.selectedUploadIds,
                    pendingPromotionRequests = state.pendingPromotionRequests,
                    onOpenPromotionSheet = onOpenPromotionSheet,
                    isLoading = state.isLoading,
                    isRefreshing = state.isRefreshing,
                    isLoadingMore = state.isLoadingMoreUploads,
                    hasMore = state.uploadsHasMore,
                    paginationError = state.uploadsPaginationError,
                    errorMessage = state.errorMessage,
                    onStatusFilterSelect = onStatusFilterSelect,
                    onToggleTeacherBulkMode = onToggleTeacherBulkMode,
                    onToggleUploadSelect = onToggleUploadSelect,
                    onOpenResource = onOpenResource,
                    onOpenUploadNewVersion = onOpenUploadNewVersion,
                    onOpenMoveFolder = onOpenMoveFolder,
                    onUploadClick = onUploadClick,
                    onRefresh = onRefresh,
                    onLoadMore = onLoadMoreUploads,
                )
                1 -> FoldersTabContent(
                    folders = rootFolders,
                    isRefreshing = state.isRefreshing,
                    onRefresh = onRefresh,
                    onOpenFolder = onOpenFolder,
                    onOpenNewFolder = onOpenNewFolder,
                    onOpenEditFolder = onOpenEditFolder,
                    onOpenDeleteFolder = onOpenDeleteFolder,
                )
                2 -> SavedOfflineTabContent(
                    files = savedOffline,
                    onOpenOfflineFile = onOpenOfflineFile,
                    onRemoveOffline = onRemoveOffline,
                    onBrowseLibraryClick = onBrowseLibraryClick,
                )
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Tab 1: Uploads Content (Server-Side Filtered & Paginated)
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun UploadsTabContent(
    uploads: List<ResourceListItem>,
    allFolders: List<FolderItem>,
    folderPaths: Map<String, String>,
    currentCollegeId: String?,
    selectedStatus: String,
    isTeacher: Boolean,
    teacherBulkMode: Boolean,
    selectedUploadIds: Set<String>,
    pendingPromotionRequests: List<PromotionRequestItem>,
    onOpenPromotionSheet: () -> Unit,
    isLoading: Boolean,
    isRefreshing: Boolean,
    isLoadingMore: Boolean,
    hasMore: Boolean,
    paginationError: String?,
    errorMessage: String?,
    onStatusFilterSelect: (String) -> Unit,
    onToggleTeacherBulkMode: () -> Unit,
    onToggleUploadSelect: (String) -> Unit,
    onOpenResource: (String) -> Unit,
    onOpenUploadNewVersion: (String) -> Unit,
    onOpenMoveFolder: (String) -> Unit,
    onUploadClick: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
) {
    val statuses = listOf("All", "APPROVED", "PENDING", "IN_REVIEW", "REJECTED")

    val filteredUploads = remember(uploads, selectedStatus) {
        if (selectedStatus == "All") {
            uploads
        } else {
            uploads.filter { it.state.name == selectedStatus }
        }
    }

    var detailsItem by remember { mutableStateOf<ResourceListItem?>(null) }
    val listState = rememberLazyListState()

    val shouldLoadMore by remember(listState, filteredUploads.size, hasMore, isLoadingMore, isLoading) {
        derivedStateOf {
            val layoutInfo = listState.layoutInfo
            val totalItems = layoutInfo.totalItemsCount
            val lastVisible = layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            hasMore && !isLoadingMore && !isLoading && totalItems > 0 && lastVisible >= totalItems - 4
        }
    }

    LaunchedEffect(shouldLoadMore) {
        if (shouldLoadMore) {
            onLoadMore()
        }
    }

    PullToRefreshBox(
        isRefreshing = isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            if (isTeacher && pendingPromotionRequests.isNotEmpty()) {
                Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)) {
                    NoteKoiActionStatusCard(
                        title = "${pendingPromotionRequests.size} platform share request${if (pendingPromotionRequests.size > 1) "s" else ""} from CRs",
                        subtitle = "Review student representative requests to publish your lecture materials platform-wide.",
                        actionLabel = "Review requests",
                        icon = Icons.Outlined.Upgrade,
                        containerColor = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        onAction = onOpenPromotionSheet,
                    )
                }
            }
            if (isTeacher) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    TextButton(
                        onClick = onToggleTeacherBulkMode,
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    ) {
                        Icon(
                            imageVector = if (teacherBulkMode) Icons.Outlined.Close else Icons.Outlined.Share,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp),
                            tint = MaterialTheme.colorScheme.primary,
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (teacherBulkMode) "Cancel bulk share" else "Bulk share",
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                }
            }

            // Horizontal Status Filter Chips (48dp height)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                statuses.forEach { status ->
                    val isSelected = selectedStatus == status
                    val label = when (status) {
                        "All" -> "All"
                        "APPROVED" -> "Approved"
                        "PENDING" -> "Pending"
                        "IN_REVIEW" -> "In review"
                        "REJECTED" -> "Rejected"
                        else -> status
                    }
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSelected) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(
                            1.dp,
                            if (isSelected) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.outlineVariant,
                        ),
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .clickable { onStatusFilterSelect(status) },
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelMedium.copy(
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                ),
                                color = if (isSelected) MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }

            if (isTeacher && teacherBulkMode) {
                Surface(
                    color = MaterialTheme.colorScheme.primaryContainer,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = "Tap uploads below to select multiple resources for batch sharing.",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        modifier = Modifier.padding(12.dp),
                    )
                }
            }

            when {
                isLoading && uploads.isEmpty() -> NoteKoiLoadingState("Loading your uploads...")
                errorMessage != null && uploads.isEmpty() -> NoteKoiErrorState(
                    message = errorMessage,
                    onRetry = onRefresh,
                )
                filteredUploads.isEmpty() -> NoteKoiEmptyState(
                    title = if (selectedStatus == "All") "No uploads yet" else "No $selectedStatus uploads",
                    description = "Share notes, slides, or assignments with your class.",
                    icon = Icons.Outlined.CloudUpload,
                    actionLabel = "Upload",
                    onAction = onUploadClick,
                )
                else -> {
                    LazyColumn(
                        state = listState,
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 96.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        items(filteredUploads, key = { it.id }) { item ->
                            val isSelected = item.id in selectedUploadIds
                            val linkedFolder = allFolders.find { it.id == item.folderId }
                            val linkedFolderPath = item.folderId?.let { folderPaths[it] } ?: linkedFolder?.name

                            UploadCardItem(
                                item = item,
                                linkedFolderLabel = linkedFolderPath,
                                currentCollegeId = currentCollegeId,
                                isTeacher = isTeacher,
                                teacherBulkMode = teacherBulkMode,
                                isSelected = isSelected,
                                onCardClick = {
                                    if (teacherBulkMode) {
                                        onToggleUploadSelect(item.id)
                                    } else {
                                        onOpenResource(item.id)
                                    }
                                },
                                onOpenDetails = { detailsItem = item },
                                onToggleSelect = { onToggleUploadSelect(item.id) },
                                onOpenUploadNewVersion = { onOpenUploadNewVersion(item.id) },
                                onMoveFolder = { onOpenMoveFolder(item.id) },
                            )
                        }

                        item(key = "uploads_paginated_footer") {
                            PaginatedFooter(
                                isLoading = isLoadingMore,
                                error = paginationError,
                                hasMore = hasMore,
                                onRetry = onLoadMore,
                                endOfListText = "End of your uploads",
                            )
                        }
                    }
                }
            }

            detailsItem?.let { item ->
                ResourceInfoBottomSheet(
                    item = item,
                    onOpenResource = {
                        onOpenResource(it)
                        detailsItem = null
                    },
                    onDismiss = { detailsItem = null },
                )
            }
        }
    }
}

@Composable
private fun UploadCardItem(
    item: ResourceListItem,
    linkedFolderLabel: String?,
    currentCollegeId: String?,
    isTeacher: Boolean,
    teacherBulkMode: Boolean,
    isSelected: Boolean,
    onCardClick: () -> Unit,
    onOpenDetails: () -> Unit,
    onToggleSelect: () -> Unit,
    onOpenUploadNewVersion: () -> Unit,
    onMoveFolder: () -> Unit,
) {
    val fileBadge = when (item.mimeType) {
        "application/pdf" -> "PDF"
        "image/png" -> "PNG"
        "image/jpeg" -> "JPG"
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> "DOCX"
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" -> "PPTX"
        else -> item.resourceType.take(4).uppercase()
    }
    val isCrossCollege = currentCollegeId != null && item.collegeId != currentCollegeId

    Surface(
        shape = RoundedCornerShape(20.dp),
        color = if (isSelected) MaterialTheme.colorScheme.primaryContainer else noteKoiCardContainerColor(),
        border = BorderStroke(
            1.dp,
            if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant,
        ),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onCardClick),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (teacherBulkMode) {
                    IconButton(
                        onClick = onToggleSelect,
                        modifier = Modifier
                            .size(48.dp)
                            .padding(top = 2.dp),
                    ) {
                        Icon(
                            imageVector = if (isSelected) Icons.Outlined.CheckBox else Icons.Outlined.CheckBoxOutlineBlank,
                            contentDescription = "Select upload",
                            tint = MaterialTheme.colorScheme.primary,
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = item.title,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = "${item.course.name} • v${item.versionNo ?: 1} • $fileBadge",
                        style = NoteKoiMonoStyle,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )

                    // Badges row
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(top = 2.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val (label, icon) = when (item.state) {
                            ResourceState.APPROVED -> "Approved" to Icons.Outlined.CheckCircle
                            ResourceState.PENDING -> "Pending" to Icons.Outlined.HourglassTop
                            ResourceState.IN_REVIEW -> "In review" to Icons.Outlined.Visibility
                            ResourceState.REJECTED -> "Rejected" to Icons.Outlined.ErrorOutline
                            ResourceState.DELETED -> "Deleted" to Icons.Outlined.Delete
                        }
                        NoteKoiStatusBadge(label = label, icon = icon)

                        if (item.college?.name != null || isCrossCollege) {
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = if (isCrossCollege) MaterialTheme.colorScheme.secondaryContainer
                                else MaterialTheme.colorScheme.surfaceContainerHigh,
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Outlined.School,
                                        contentDescription = null,
                                        modifier = Modifier.size(13.dp),
                                        tint = if (isCrossCollege) MaterialTheme.colorScheme.onSecondaryContainer
                                        else MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    Text(
                                        text = item.college?.name ?: "Other college",
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = if (isCrossCollege) MaterialTheme.colorScheme.onSecondaryContainer
                                        else MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }

                        if (isTeacher) {
                            AudiencePill(audience = item.audience)
                        }

                        if (item.isProtected) {
                            ProtectedBadge()
                        }

                        if (!linkedFolderLabel.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Icon(
                                        Icons.Outlined.Folder,
                                        contentDescription = null,
                                        modifier = Modifier.size(14.dp),
                                        tint = MaterialTheme.colorScheme.primary,
                                    )
                                    Text(
                                        text = linkedFolderLabel,
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Explicit Rejected Upload Reason & Recovery CTA
            if (item.state == ResourceState.REJECTED) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.errorContainer,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.error),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "CR Rejection Reason: ${item.rejectionReason ?: "Content needs revision or pages are cut off."}",
                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                            color = MaterialTheme.colorScheme.onErrorContainer,
                        )
                        Button(
                            onClick = onOpenUploadNewVersion,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.error,
                                contentColor = MaterialTheme.colorScheme.onError,
                            ),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        ) {
                            Icon(Icons.Outlined.UploadFile, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Upload new version", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold))
                        }
                    }
                }
            }

            // Action Row with Details & Move Folder (>= 48dp targets)
            if (!teacherBulkMode) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    OutlinedButton(
                        onClick = onOpenDetails,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    ) {
                        Icon(Icons.Outlined.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Details", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold))
                    }

                    OutlinedButton(
                        onClick = onMoveFolder,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.DriveFileMove, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (linkedFolderLabel != null) "Move" else "Assign folder",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AudiencePill(audience: AudienceType) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
    ) {
        Text(
            text = audience.label,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
        )
    }
}

// ---------------------------------------------------------------------------
// Tab 2: Folders Content (Root List)
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FoldersTabContent(
    folders: List<FolderItem>,
    isRefreshing: Boolean,
    onRefresh: () -> Unit,
    onOpenFolder: (String) -> Unit,
    onOpenNewFolder: () -> Unit,
    onOpenEditFolder: (FolderItem) -> Unit,
    onOpenDeleteFolder: (String) -> Unit,
) {
    PullToRefreshBox(
        isRefreshing = isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Organize your uploads",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Button(
                    onClick = onOpenNewFolder,
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                    ),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.CreateNewFolder, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("New folder", style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold))
                }
            }

            if (folders.isEmpty()) {
                NoteKoiEmptyState(
                    title = "No personal folders",
                    description = "Create folders to group your notes and files by course, exam, or topic.",
                    icon = Icons.Outlined.FolderOpen,
                    actionLabel = "Create folder",
                    onAction = onOpenNewFolder,
                )
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 96.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(folders, key = { it.id }) { folder ->
                        FolderRowCard(
                            folder = folder,
                            onOpen = { onOpenFolder(folder.id) },
                            onEdit = { onOpenEditFolder(folder) },
                            onDelete = { onOpenDeleteFolder(folder.id) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun FolderRowCard(
    folder: FolderItem,
    onOpen: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    var isMenuOpen by remember { mutableStateOf(false) }
    val subfolderCount = maxOf(folder.childCount, folder.children.size)
    val metaText = if (subfolderCount > 0) {
        "$subfolderCount subfolder${if (subfolderCount > 1) "s" else ""} • ${folder.resourceCount} uploads"
    } else {
        "${folder.resourceCount} linked uploads"
    }

    Surface(
        shape = RoundedCornerShape(20.dp),
        color = noteKoiCardContainerColor(),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpen),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = Modifier.size(44.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        Icons.Outlined.Folder,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier.size(24.dp),
                    )
                }
            }

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = folder.name,
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = metaText,
                    style = NoteKoiMonoStyle,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Box {
                IconButton(
                    onClick = { isMenuOpen = true },
                    modifier = Modifier.size(48.dp),
                ) {
                    Icon(Icons.Outlined.MoreVert, contentDescription = "Folder options")
                }
                DropdownMenu(
                    expanded = isMenuOpen,
                    onDismissRequest = { isMenuOpen = false },
                ) {
                    DropdownMenuItem(
                        text = { Text("Rename") },
                        leadingIcon = { Icon(Icons.Outlined.Edit, contentDescription = null) },
                        onClick = {
                            isMenuOpen = false
                            onEdit()
                        },
                    )
                    DropdownMenuItem(
                        text = { Text("Delete") },
                        leadingIcon = { Icon(Icons.Outlined.DeleteOutline, contentDescription = null) },
                        onClick = {
                            isMenuOpen = false
                            onDelete()
                        },
                    )
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Folder Detail Screen (Hierarchical Drill-Down with Breadcrumbs)
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FolderDetailContent(
    folder: FolderItem,
    breadcrumb: List<FolderItem>,
    childFolders: List<FolderItem>,
    linkedUploads: List<ResourceListItem>,
    currentCollegeId: String?,
    isLoading: Boolean,
    isRefreshing: Boolean,
    errorMessage: String?,
    onBack: () -> Unit,
    onSelectBreadcrumbFolder: (String?) -> Unit,
    onOpenSubfolder: (String) -> Unit,
    onCreateSubfolder: () -> Unit,
    onEditFolder: (FolderItem) -> Unit,
    onDeleteFolder: (String) -> Unit,
    onRefresh: () -> Unit,
    onOpenResource: (String) -> Unit,
    onUnlinkResource: (String) -> Unit,
    onUploadToFolder: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var detailsItem by remember { mutableStateOf<ResourceListItem?>(null) }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = folder.name,
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
                navigationIcon = {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(
                        onClick = onCreateSubfolder,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(Icons.Outlined.CreateNewFolder, contentDescription = "New subfolder")
                    }
                    Button(
                        onClick = onUploadToFolder,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .padding(end = 8.dp)
                            .defaultMinSize(minHeight = 48.dp),
                    ) {
                        Icon(Icons.Outlined.UploadFile, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Upload")
                    }
                },
            )
        },
    ) { innerPadding ->
        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Clickable Breadcrumb Trail: All Folders > CSE > Midterm
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerHigh,
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .clickable { onSelectBreadcrumbFolder(null) },
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = "All Folders",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }

                    breadcrumb.forEachIndexed { index, crumb ->
                        Icon(
                            imageVector = Icons.Outlined.ChevronRight,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        val isCurrent = index == breadcrumb.lastIndex
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = if (isCurrent) MaterialTheme.colorScheme.primaryContainer
                            else MaterialTheme.colorScheme.surfaceContainerHigh,
                            modifier = Modifier
                                .defaultMinSize(minHeight = 48.dp)
                                .clickable(enabled = !isCurrent) { onSelectBreadcrumbFolder(crumb.id) },
                        ) {
                            Box(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = crumb.name,
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        fontWeight = if (isCurrent) FontWeight.Bold else FontWeight.Medium,
                                    ),
                                    color = if (isCurrent) MaterialTheme.colorScheme.onPrimaryContainer
                                    else MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }

                when {
                    isLoading && childFolders.isEmpty() && linkedUploads.isEmpty() -> {
                        NoteKoiLoadingState("Loading folder contents...")
                    }
                    errorMessage != null && childFolders.isEmpty() && linkedUploads.isEmpty() -> {
                        NoteKoiErrorState(message = errorMessage, onRetry = onRefresh)
                    }
                    childFolders.isEmpty() && linkedUploads.isEmpty() -> {
                        NoteKoiEmptyState(
                            title = "Folder is empty",
                            description = "Create a subfolder or assign uploads to keep this folder organized.",
                            icon = Icons.Outlined.FolderOpen,
                            actionLabel = "New subfolder",
                            onAction = onCreateSubfolder,
                        )
                    }
                    else -> {
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            contentPadding = PaddingValues(bottom = 96.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            if (childFolders.isNotEmpty()) {
                                item(key = "subfolders_header") {
                                    Text(
                                        text = "Subfolders (${childFolders.size})",
                                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                items(childFolders, key = { "sub_${it.id}" }) { sub ->
                                    FolderRowCard(
                                        folder = sub,
                                        onOpen = { onOpenSubfolder(sub.id) },
                                        onEdit = { onEditFolder(sub) },
                                        onDelete = { onDeleteFolder(sub.id) },
                                    )
                                }
                            }

                            if (linkedUploads.isNotEmpty()) {
                                item(key = "linked_uploads_header") {
                                    Text(
                                        text = "Files (${linkedUploads.size})",
                                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.padding(top = if (childFolders.isNotEmpty()) 6.dp else 0.dp),
                                    )
                                }
                                items(linkedUploads, key = { "file_${it.id}" }) { item ->
                                    val isCrossCollege = currentCollegeId != null && item.collegeId != currentCollegeId
                                    Surface(
                                        shape = RoundedCornerShape(18.dp),
                                        color = noteKoiCardContainerColor(),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable { onOpenResource(item.id) },
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(14.dp),
                                            verticalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                            ) {
                                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                                    Text(
                                                        text = item.title,
                                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                                        maxLines = 2,
                                                        overflow = TextOverflow.Ellipsis,
                                                    )
                                                    Text(
                                                        text = "${item.course.name} • v${item.versionNo ?: 1}",
                                                        style = NoteKoiMonoStyle,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    )
                                                }
                                                if (item.isProtected) {
                                                    ProtectedBadge()
                                                }
                                            }
                                            if (isCrossCollege && item.college?.name != null) {
                                                Surface(
                                                    shape = RoundedCornerShape(999.dp),
                                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                                ) {
                                                    Text(
                                                        text = item.college!!.name,
                                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                                    )
                                                }
                                            }
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically,
                                            ) {
                                                OutlinedButton(
                                                    onClick = { detailsItem = item },
                                                    shape = RoundedCornerShape(999.dp),
                                                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                                ) {
                                                    Icon(Icons.Outlined.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                                                    Spacer(Modifier.width(6.dp))
                                                    Text("Details", style = MaterialTheme.typography.labelSmall)
                                                }
                                                OutlinedButton(
                                                    onClick = { onUnlinkResource(item.id) },
                                                    shape = RoundedCornerShape(8.dp),
                                                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                                ) {
                                                    Text("Unlink", style = MaterialTheme.typography.labelSmall)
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

            detailsItem?.let { item ->
                ResourceInfoBottomSheet(
                    item = item,
                    onOpenResource = {
                        onOpenResource(it)
                        detailsItem = null
                    },
                    onDismiss = { detailsItem = null },
                )
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Tab 3: Saved Offline Content (Zero Network Resilience)
// ---------------------------------------------------------------------------

@Composable
fun SavedOfflineScreen(
    onOpenOfflineFile: (DownloadedFileEntity) -> Unit,
    viewModel: MySpaceViewModel = hiltViewModel(),
) {
    val files by viewModel.savedOffline.collectAsStateWithLifecycle()
    SavedOfflineTabContent(
        files = files,
        onOpenOfflineFile = onOpenOfflineFile,
        onRemoveOffline = viewModel::removeOffline,
        onBrowseLibraryClick = {},
    )
}

@Composable
private fun SavedOfflineTabContent(
    files: List<DownloadedFileEntity>,
    onOpenOfflineFile: (DownloadedFileEntity) -> Unit,
    onRemoveOffline: (String) -> Unit,
    onBrowseLibraryClick: () -> Unit,
) {
    var removingFile by remember { mutableStateOf<DownloadedFileEntity?>(null) }

    if (removingFile != null) {
        val target = removingFile!!
        AlertDialog(
            onDismissRequest = { removingFile = null },
            title = { Text("Remove Offline Copy", style = MaterialTheme.typography.titleLarge) },
            text = {
                Text(
                    text = "Are you sure you want to remove '${target.title}' from this device? You can download it again anytime online.",
                    style = MaterialTheme.typography.bodyMedium,
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onRemoveOffline(target.resourceId)
                        removingFile = null
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError,
                    ),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Remove")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { removingFile = null },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Shield Info Card
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = MaterialTheme.colorScheme.tertiaryContainer,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Icon(
                    Icons.Outlined.Shield,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onTertiaryContainer,
                    modifier = Modifier.size(22.dp),
                )
                Text(
                    text = "Protected files stay encrypted inside NoteKoi and remain readable offline until explicit sign out.",
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                    color = MaterialTheme.colorScheme.onTertiaryContainer,
                    lineHeight = 18.sp,
                )
            }
        }

        if (files.isEmpty()) {
            NoteKoiEmptyState(
                title = "No files saved offline",
                description = "Save any approved study material to read without internet — including encrypted Protected notes.",
                icon = Icons.Outlined.DownloadDone,
                actionLabel = "Browse Library",
                onAction = onBrowseLibraryClick,
            )
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 96.dp),
                modifier = Modifier.fillMaxSize(),
            ) {
                items(files, key = { it.resourceId }) { file ->
                    val fileBadge = when (file.mimeType) {
                        "application/pdf" -> "PDF"
                        "image/png" -> "PNG"
                        "image/jpeg" -> "JPG"
                        else -> "FILE"
                    }
                    val isOutdated = file.latestKnownVersionNo > file.versionNo

                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = noteKoiCardContainerColor(),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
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
                                Text(
                                    text = "${file.courseName} • v${file.versionNo} • $fileBadge",
                                    style = NoteKoiMonoStyle,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    if (file.isProtected) {
                                        ProtectedBadge()
                                    } else {
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                        ) {
                                            Text(
                                                text = "Standard",
                                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                            )
                                        }
                                    }
                                }
                            }

                            Text(
                                text = file.title,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            )

                            if (isOutdated) {
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MaterialTheme.colorScheme.tertiaryContainer,
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text(
                                        text = "New version v${file.latestKnownVersionNo} available online",
                                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.onTertiaryContainer,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Button(
                                    onClick = { onOpenOfflineFile(file) },
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier
                                        .weight(1f)
                                        .defaultMinSize(minHeight = 48.dp),
                                ) {
                                    Icon(Icons.AutoMirrored.Outlined.MenuBook, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Open offline", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold))
                                }
                                OutlinedButton(
                                    onClick = { removingFile = file },
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                ) {
                                    Text("Remove", style = MaterialTheme.typography.labelMedium)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Bottom Sheets: Searchable Folder Picker & Teacher Bulk Share
// ---------------------------------------------------------------------------

@Composable
private fun FolderPickerBottomSheet(
    folders: List<FolderItem>,
    folderPaths: Map<String, String>,
    selectedFolderId: String?,
    onSelectFolder: (String?) -> Unit,
    onDismiss: () -> Unit,
) {
    val options = remember(folders, folderPaths) {
        val unassigned = PickerOption(
            id = UNASSIGNED_FOLDER_ID,
            title = "None (Unassigned)",
            subtitle = "Keep upload outside personal folders",
        )
        val folderItems = folders.map { folder ->
            val path = folderPaths[folder.id]
            PickerOption(
                id = folder.id,
                title = folder.name,
                subtitle = if (!path.isNullOrBlank() && path != folder.name) path else "Top-level folder",
                badge = "${folder.resourceCount} items",
            )
        }
        listOf(unassigned) + folderItems
    }

    SearchableSingleSelectSheet(
        title = "Move to folder",
        groups = listOf(PickerGroup(title = "", items = options)),
        selectedId = selectedFolderId ?: UNASSIGNED_FOLDER_ID,
        totalCount = folders.size,
        onSelect = { option ->
            onSelectFolder(if (option.id == UNASSIGNED_FOLDER_ID) null else option.id)
        },
        onDismiss = onDismiss,
    )
}

@Composable
private fun BulkShareBottomSheet(
    availableSessions: List<EntityRef>,
    selectedCount: Int,
    onShare: (List<String>) -> Unit,
    onDismiss: () -> Unit,
) {
    var selectedSessionIds by remember { mutableStateOf<Set<String>>(emptySet()) }

    val groupedSessions = remember(availableSessions) {
        val groups = availableSessions.groupBy { it.code ?: "Sessions" }
        groups.map { (deptName, items) ->
            PickerGroup(deptName, items.map { PickerOption(it.id, it.name) })
        }
    }

    SearchableMultiSelectSheet(
        title = "Share $selectedCount uploads to batches",
        groups = groupedSessions,
        selectedIds = selectedSessionIds,
        onSelectionChanged = { selectedSessionIds = it },
        onApply = { onShare(it.toList()) },
        onDismiss = onDismiss,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TeacherPromotionRequestsSheet(
    requests: List<PromotionRequestItem>,
    onApprove: (String) -> Unit,
    onDismissRequest: (String, String?) -> Unit,
    onDismiss: () -> Unit,
) {
    var dismissingRequestId by remember { mutableStateOf<String?>(null) }
    var dismissReason by remember { mutableStateOf("") }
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
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = "Platform Share Requests",
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    )
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = MaterialTheme.colorScheme.primaryContainer,
                    ) {
                        Text(
                            text = "${requests.size}",
                            style = NoteKoiMonoStyle.copy(
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                            ),
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                        )
                    }
                }

                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Close, contentDescription = "Close")
                }
            }

            if (requests.isEmpty()) {
                NoteKoiEmptyState(
                    title = "No pending requests",
                    description = "When Class Representatives request platform-wide publishing for your lecture materials, they will appear here.",
                    icon = Icons.Outlined.Upgrade,
                )
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 24.dp),
                ) {
                    items(requests, key = { it.id }) { req ->
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = noteKoiCardContainerColor(),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Text(
                                    text = req.resource?.title ?: "Lecture Resource",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                )

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = MaterialTheme.colorScheme.secondaryContainer,
                                    ) {
                                        Text(
                                            text = "Requested by ${req.requestedBy?.name ?: "CR"} · ${req.session?.name ?: "Batch"}",
                                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                        )
                                    }
                                }

                                if (!req.note.isNullOrBlank()) {
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Text(
                                            text = "Note: \"${req.note}\"",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.padding(10.dp),
                                        )
                                    }
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Button(
                                        onClick = { onApprove(req.id) },
                                        shape = RoundedCornerShape(999.dp),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = MaterialTheme.colorScheme.primary,
                                            contentColor = MaterialTheme.colorScheme.onPrimary,
                                        ),
                                        modifier = Modifier
                                            .weight(1f)
                                            .defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Approve & Promote", style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold))
                                    }

                                    OutlinedButton(
                                        onClick = {
                                            dismissingRequestId = req.id
                                        },
                                        shape = RoundedCornerShape(999.dp),
                                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                                    ) {
                                        Text("Dismiss", style = MaterialTheme.typography.labelMedium)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    dismissingRequestId?.let { reqId ->
        AlertDialog(
            onDismissRequest = { dismissingRequestId = null },
            title = { Text("Dismiss Promotion Request", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Provide an optional reason for dismissing this request:", style = MaterialTheme.typography.bodyMedium)
                    OutlinedTextField(
                        value = dismissReason,
                        onValueChange = { dismissReason = it },
                        placeholder = { Text("Reason (optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDismissRequest(reqId, dismissReason.takeIf { it.isNotBlank() })
                        dismissingRequestId = null
                        dismissReason = ""
                    },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Confirm Dismiss")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { dismissingRequestId = null },
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
            },
        )
    }
}

// ---------------------------------------------------------------------------
// Previews (Warm Paper Light & Pine Charcoal Dark)
// ---------------------------------------------------------------------------

private val previewUploads = listOf(
    ResourceListItem(
        id = "r1",
        title = "Operating Systems Virtual Memory & Demand Paging",
        resourceType = "NOTES",
        audience = AudienceType.COLLEGE,
        isProtected = false,
        folderId = "f1",
        state = ResourceState.APPROVED,
        uploaderType = UploaderType.STUDENT,
        collegeId = "col1",
        createdAt = "2026-11-20T00:00:00Z",
        updatedAt = "2026-11-20T00:00:00Z",
        uploader = EntityRef("u1", "Arafat Rahman"),
        college = EntityRef("col1", "Rajshahi College"),
        department = EntityRef("d1", "CSE"),
        course = EntityRef("c1", "CSE-301 Operating Systems"),
        versionNo = 1,
        mimeType = "application/pdf",
        sizeBytes = 4_200_000L,
    ),
    ResourceListItem(
        id = "r2",
        title = "DBMS Normalization 1NF to BCNF Handwritten Notes",
        resourceType = "NOTES",
        audience = AudienceType.COLLEGE,
        isProtected = true,
        folderId = null,
        state = ResourceState.REJECTED,
        rejectionReason = "Pages 4 and 5 are cut off and unreadable. Please rescan clearly.",
        uploaderType = UploaderType.STUDENT,
        collegeId = "col1",
        createdAt = "2026-11-21T00:00:00Z",
        updatedAt = "2026-11-21T00:00:00Z",
        uploader = EntityRef("u1", "Arafat Rahman"),
        college = EntityRef("col1", "Rajshahi College"),
        department = EntityRef("d1", "CSE"),
        course = EntityRef("c2", "CSE-302 Database Management Systems"),
        versionNo = 1,
        mimeType = "application/pdf",
        sizeBytes = 8_100_000L,
    ),
)

private val previewFolders = listOf(
    FolderItem(id = "f1", name = "Midterm Notes", resourceCount = 4, childCount = 1, createdAt = "2026-11-20T00:00:00Z", updatedAt = "2026-11-20T00:00:00Z"),
    FolderItem(id = "f2", name = "Lab Reports", resourceCount = 2, childCount = 0, createdAt = "2026-11-20T00:00:00Z", updatedAt = "2026-11-20T00:00:00Z"),
)

private val previewOffline = listOf(
    DownloadedFileEntity(
        resourceId = "r1",
        title = "Operating Systems Virtual Memory & Demand Paging",
        courseName = "CSE-301 Operating Systems",
        versionNo = 1,
        isProtected = false,
        mimeType = "application/pdf",
        sizeBytes = 4_200_000L,
        encryptedPath = null,
        mediaStoreUri = "content://downloads/r1.pdf",
        savedAtEpochMs = 1732900000000L,
        latestKnownVersionNo = 1,
    ),
    DownloadedFileEntity(
        resourceId = "r2",
        title = "Computer Networks Routing Algorithms Summary",
        courseName = "CSE-303 Computer Networks",
        versionNo = 1,
        isProtected = true,
        mimeType = "application/pdf",
        sizeBytes = 6_500_000L,
        encryptedPath = "r2.enc",
        mediaStoreUri = null,
        savedAtEpochMs = 1732900000000L,
        latestKnownVersionNo = 2, // Outdated: v2 available
    ),
)

@Preview(name = "My Space - Uploads Student Light (Warm Paper)", showBackground = true, widthDp = 390, heightDp = 844)
@Composable
private fun MySpaceUploadsStudentLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        MySpaceContent(
            state = MySpaceUiState(uploads = previewUploads, folders = previewFolders, currentCollegeId = "col1"),
            savedOffline = previewOffline,
            selectedTab = 0,
            onTabSelect = {},
            onStatusFilterSelect = {},
            onToggleTeacherBulkMode = {},
            onToggleUploadSelect = {},
            onOpenBulkShare = {},
            onOpenResource = {},
            onOpenUploadNewVersion = {},
            onOpenMoveFolder = {},
            onOpenFolder = {},
            onOpenNewFolder = {},
            onOpenEditFolder = {},
            onOpenDeleteFolder = {},
            onOpenOfflineFile = {},
            onRemoveOffline = {},
            onUploadClick = {},
            onBrowseLibraryClick = {},
        )
    }
}

@Preview(name = "My Space - Teacher Bulk Share Light (Warm Paper)", showBackground = true, widthDp = 390, heightDp = 844)
@Composable
private fun MySpaceUploadsTeacherBulkSharePreview() {
    NoteKoiTheme(darkTheme = false) {
        MySpaceContent(
            state = MySpaceUiState(
                uploads = previewUploads,
                folders = previewFolders,
                isTeacher = true,
                teacherBulkMode = true,
                selectedUploadIds = setOf("r1", "r2"),
            ),
            savedOffline = previewOffline,
            selectedTab = 0,
            onTabSelect = {},
            onStatusFilterSelect = {},
            onToggleTeacherBulkMode = {},
            onToggleUploadSelect = {},
            onOpenBulkShare = {},
            onOpenResource = {},
            onOpenUploadNewVersion = {},
            onOpenMoveFolder = {},
            onOpenFolder = {},
            onOpenNewFolder = {},
            onOpenEditFolder = {},
            onOpenDeleteFolder = {},
            onOpenOfflineFile = {},
            onRemoveOffline = {},
            onUploadClick = {},
            onBrowseLibraryClick = {},
        )
    }
}

@Preview(name = "My Space - Folders Light (Warm Paper)", showBackground = true, widthDp = 390, heightDp = 844)
@Composable
private fun MySpaceFoldersLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        MySpaceContent(
            state = MySpaceUiState(uploads = previewUploads, folders = previewFolders),
            savedOffline = previewOffline,
            selectedTab = 1,
            onTabSelect = {},
            onStatusFilterSelect = {},
            onToggleTeacherBulkMode = {},
            onToggleUploadSelect = {},
            onOpenBulkShare = {},
            onOpenResource = {},
            onOpenUploadNewVersion = {},
            onOpenMoveFolder = {},
            onOpenFolder = {},
            onOpenNewFolder = {},
            onOpenEditFolder = {},
            onOpenDeleteFolder = {},
            onOpenOfflineFile = {},
            onRemoveOffline = {},
            onUploadClick = {},
            onBrowseLibraryClick = {},
        )
    }
}

@Preview(name = "My Space - Saved Offline Dark (Pine Charcoal)", showBackground = true, widthDp = 390, heightDp = 844)
@Composable
private fun MySpaceSavedOfflineDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        MySpaceContent(
            state = MySpaceUiState(uploads = previewUploads, folders = previewFolders),
            savedOffline = previewOffline,
            selectedTab = 2,
            onTabSelect = {},
            onStatusFilterSelect = {},
            onToggleTeacherBulkMode = {},
            onToggleUploadSelect = {},
            onOpenBulkShare = {},
            onOpenResource = {},
            onOpenUploadNewVersion = {},
            onOpenMoveFolder = {},
            onOpenFolder = {},
            onOpenNewFolder = {},
            onOpenEditFolder = {},
            onOpenDeleteFolder = {},
            onOpenOfflineFile = {},
            onRemoveOffline = {},
            onUploadClick = {},
            onBrowseLibraryClick = {},
        )
    }
}
