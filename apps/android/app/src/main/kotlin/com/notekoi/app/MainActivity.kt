package com.notekoi.app

import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.material3.windowsizeclass.calculateWindowSizeClass
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.database.DownloadedFileDao
import com.notekoi.core.database.DownloadedFileEntity
import com.notekoi.core.model.ProfileVerificationStatus
import com.notekoi.core.model.UserRoleType
import com.notekoi.core.model.UserType
import com.notekoi.core.network.LogoutRequest
import com.notekoi.core.network.NoteKoiApi
import com.notekoi.core.network.UpdateProfileRequest
import com.notekoi.core.network.UpdateStudentProfileRequest
import com.notekoi.core.ui.components.NoteKoiSubScreenTopBar
import com.notekoi.core.ui.components.NoteKoiTopAppBar
import com.notekoi.core.ui.components.NoteKoiUploadFab
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import com.notekoi.feature.admin.AdminScreen
import com.notekoi.feature.auth.AuthFlowScreen
import com.notekoi.feature.auth.ResubmitProfileDialog
import com.notekoi.feature.auth.SessionRevokedDialog
import com.notekoi.feature.auth.SignOutConfirmDialog
import com.notekoi.feature.home.HomeScreen
import com.notekoi.feature.inbox.InboxScreen
import com.notekoi.feature.inbox.InboxViewModel
import com.notekoi.feature.inbox.ProfileScreen
import com.notekoi.feature.library.LibraryScreen
import com.notekoi.feature.myspace.MySpaceScreen
import com.notekoi.feature.myspace.SavedOfflineScreen
import com.notekoi.feature.resource.ResourceDetailScreen
import com.notekoi.feature.review.ReviewScreen
import com.notekoi.feature.upload.ProgressiveUploadDialog
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class RootTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Outlined.Home),
    LIBRARY("Library", Icons.AutoMirrored.Outlined.MenuBook),
    MY_SPACE("My Space", Icons.Outlined.FolderOpen),
    MANAGE("Manage", Icons.Outlined.AdminPanelSettings),
    PROFILE("Profile", Icons.Outlined.AccountCircle),
    SAVED_OFFLINE("Saved offline", Icons.Outlined.DownloadDone),
    ACCOUNT("Account", Icons.Outlined.Login),
}

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject lateinit var sessionManager: SessionManager
    @Inject lateinit var api: NoteKoiApi
    @Inject lateinit var downloadedFileDao: DownloadedFileDao

    @OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        sessionManager.setOffline(!isNetworkAvailable())

        setContent {
            NoteKoiTheme {
                val windowSize = calculateWindowSizeClass(this)
                val useRail = windowSize.widthSizeClass != WindowWidthSizeClass.Compact
                val session by sessionManager.state.collectAsStateWithLifecycle()
                val savedFiles by downloadedFileDao.observeAll().collectAsStateWithLifecycle(initialValue = emptyList())
                val scope = rememberCoroutineScope()

                NoteKoiAppShell(
                    session = session,
                    useRail = useRail,
                    savedFiles = savedFiles,
                    onAcknowledgeRevocation = { sessionManager.acknowledgeRevocation() },
                    onSignOut = {
                        scope.launch {
                            runCatching { api.logout(LogoutRequest()) }
                            sessionManager.onExplicitSignOut()
                        }
                    },
                    onUpdateDisplayName = { newName ->
                        scope.launch {
                            runCatching {
                                val updated = api.updateProfile(UpdateProfileRequest(name = newName)).data
                                sessionManager.updateUser(updated)
                            }
                        }
                    },
                    onToggleCrossCollege = { enabled ->
                        scope.launch {
                            runCatching {
                                val updated = api.updateStudentOtherColleges(UpdateStudentProfileRequest(includeOtherColleges = enabled)).data
                                sessionManager.updateUser(updated)
                            }
                        }
                    },
                    onClearPreviewCache = {
                        runCatching {
                            cacheDir.deleteRecursively()
                            cacheDir.mkdirs()
                        }
                    },
                )
            }
        }
    }

    private fun isNetworkAvailable(): Boolean {
        val cm = getSystemService(ConnectivityManager::class.java) ?: return false
        val network: Network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }
}

@Composable
fun NoteKoiAppShell(
    session: SessionState,
    useRail: Boolean,
    onAcknowledgeRevocation: () -> Unit,
    onSignOut: () -> Unit,
    onUpdateDisplayName: (String) -> Unit = {},
    onToggleCrossCollege: (Boolean) -> Unit = {},
    onClearPreviewCache: () -> Unit = {},
    savedFiles: List<DownloadedFileEntity> = emptyList(),
) {
    var showAuthScreen by remember { mutableStateOf(false) }
    var openResourceId by remember { mutableStateOf<String?>(null) }
    var showUploadDialog by remember { mutableStateOf(false) }
    var showResubmitDialog by remember { mutableStateOf(false) }
    var showSignOutConfirm by remember { mutableStateOf(false) }
    var showInboxOverlay by remember { mutableStateOf(false) }

    val inboxViewModel: InboxViewModel = hiltViewModel()
    val inboxState by inboxViewModel.uiState.collectAsStateWithLifecycle()
    val unreadCount = inboxState.unreadCount

    val auth = session as? SessionState.Authenticated
    val isOffline = auth?.isOffline == true

    LaunchedEffect(auth?.user?.id, isOffline) {
        if (auth != null && !isOffline) {
            inboxViewModel.load()
        }
    }

    if (showAuthScreen && session !is SessionState.Authenticated) {
        AuthFlowScreen(
            onAuthenticated = { showAuthScreen = false },
            onContinueAsGuest = { showAuthScreen = false },
        )
        return
    }

    openResourceId?.let { resourceId ->
        ResourceDetailScreen(
            resourceId = resourceId,
            onBack = { openResourceId = null },
        )
        return
    }

    val tabs = remember(session) {
        when (session) {
            is SessionState.Guest, is SessionState.Revoked -> listOf(
                RootTab.LIBRARY,
                RootTab.SAVED_OFFLINE,
                RootTab.ACCOUNT,
            )
            is SessionState.Authenticated -> {
                val roleTypes = session.user.roles.map { it.role }
                val hasManageRole = session.user.type == UserType.PLATFORM_ADMIN ||
                    UserRoleType.SUB_ADMIN in roleTypes ||
                    UserRoleType.CR in roleTypes ||
                    UserRoleType.CO_CR in roleTypes

                if (hasManageRole) {
                    listOf(RootTab.HOME, RootTab.LIBRARY, RootTab.MY_SPACE, RootTab.MANAGE, RootTab.PROFILE)
                } else {
                    listOf(RootTab.HOME, RootTab.LIBRARY, RootTab.MY_SPACE, RootTab.PROFILE)
                }
            }
        }
    }

    var selectedTab by remember(tabs) { mutableStateOf(tabs.first()) }
    var mySpaceInitialTab by remember { mutableIntStateOf(0) }
    val isGuest = auth == null
    val isActiveUser = auth != null &&
        (auth.user.type == UserType.PLATFORM_ADMIN ||
            auth.user.profile?.verificationStatus == ProfileVerificationStatus.ACTIVE)

    if (showInboxOverlay) {
        BackHandler { showInboxOverlay = false }
        Scaffold(
            topBar = {
                NoteKoiSubScreenTopBar(
                    title = "Inbox",
                    subtitle = if (unreadCount > 0) "$unreadCount unread" else "Notifications",
                    onBack = { showInboxOverlay = false },
                )
            },
        ) { innerPad ->
            Box(modifier = Modifier.padding(innerPad)) {
                InboxScreen(
                    onOpenResource = {
                        openResourceId = it
                        showInboxOverlay = false
                    },
                    onOpenMySpace = {
                        mySpaceInitialTab = 0
                        selectedTab = RootTab.MY_SPACE
                        showInboxOverlay = false
                    },
                    onOpenReview = {
                        selectedTab = RootTab.MANAGE
                        showInboxOverlay = false
                    },
                    onBrowseLibrary = {
                        selectedTab = RootTab.LIBRARY
                        showInboxOverlay = false
                    },
                )
            }
        }
        return
    }

    if (session is SessionState.Revoked) {
        SessionRevokedDialog(
            reason = session.message,
            onSignInAgain = {
                onAcknowledgeRevocation()
                showAuthScreen = true
            },
            onOpenSavedOffline = {
                onAcknowledgeRevocation()
                selectedTab = if (RootTab.SAVED_OFFLINE in tabs) RootTab.SAVED_OFFLINE else RootTab.MY_SPACE
                mySpaceInitialTab = 2
            },
        )
    }

    if (showResubmitDialog && auth != null) {
        ResubmitProfileDialog(
            user = auth.user,
            onDismiss = { showResubmitDialog = false },
        )
    }

    if (showUploadDialog) {
        ProgressiveUploadDialog(
            onDismiss = { showUploadDialog = false },
            onEnqueued = { showUploadDialog = false },
        )
    }

    if (showSignOutConfirm) {
        SignOutConfirmDialog(
            onConfirmSignOut = {
                showSignOutConfirm = false
                onSignOut()
            },
            onDismiss = { showSignOutConfirm = false },
        )
    }

    val showUploadFab = isActiveUser && !isOffline &&
        (selectedTab == RootTab.HOME || selectedTab == RootTab.LIBRARY || selectedTab == RootTab.MY_SPACE)

    val userInitials = auth?.user?.name
        ?.split(" ")
        ?.mapNotNull { it.firstOrNull()?.uppercaseChar() }
        ?.take(2)
        ?.joinToString("")
        ?.ifEmpty { "NK" } ?: "NK"

    val topAppBarSubtitle = remember(auth) {
        if (auth == null) {
            "Guest · Public Platform"
        } else {
            val user = auth.user
            val profile = user.profile
            val collegeName = profile?.college?.name ?: "NoteKoi College"
            when {
                user.type == UserType.PLATFORM_ADMIN -> "Platform Admin · Global"
                UserRoleType.SUB_ADMIN in user.roles.map { it.role } -> "Sub Admin · $collegeName"
                user.type == UserType.TEACHER -> "Teacher · $collegeName"
                UserRoleType.CR in user.roles.map { it.role } || UserRoleType.CO_CR in user.roles.map { it.role } -> {
                    val sessionName = profile?.session?.name ?: ""
                    if (sessionName.isNotBlank()) "CR · $collegeName · $sessionName" else "CR · $collegeName"
                }
                else -> {
                    val sessionName = profile?.session?.name ?: ""
                    if (sessionName.isNotBlank()) "$collegeName · $sessionName" else collegeName
                }
            }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            NoteKoiTopAppBar(
                title = selectedTab.label,
                subtitle = topAppBarSubtitle,
                isOffline = isOffline,
                isGuest = isGuest,
                userInitials = userInitials,
                unreadNotificationCount = unreadCount,
                onNotificationClick = { showInboxOverlay = true },
                onSearchClick = null,
                onProfileOrSignInClick = {
                    if (isGuest) {
                        showAuthScreen = true
                    } else if (RootTab.PROFILE in tabs) {
                        selectedTab = RootTab.PROFILE
                    }
                },
            )
        },
        floatingActionButton = {
            if (showUploadFab) {
                NoteKoiUploadFab(
                    onClick = { showUploadDialog = true },
                )
            }
        },
        bottomBar = {
            if (!useRail) {
                Surface(
                    color = MaterialTheme.colorScheme.surfaceContainer,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    NavigationBar(
                        containerColor = Color.Transparent,
                    ) {
                        tabs.forEach { tab ->
                            NavigationBarItem(
                                selected = selectedTab == tab,
                                onClick = {
                                    if (tab == RootTab.ACCOUNT) {
                                        showAuthScreen = true
                                    } else {
                                        selectedTab = tab
                                    }
                                },
                                icon = {
                                    Icon(
                                        imageVector = tab.icon,
                                        contentDescription = tab.label,
                                    )
                                },
                                label = {
                                    Text(
                                        text = tab.label,
                                        style = MaterialTheme.typography.labelMedium.copy(
                                            fontWeight = if (selectedTab == tab) FontWeight.Bold else FontWeight.Medium,
                                        ),
                                    )
                                },
                                colors = NavigationBarItemDefaults.colors(
                                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                                    selectedIconColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                    selectedTextColor = MaterialTheme.colorScheme.onSurface,
                                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                ),
                            )
                        }
                    }
                }
            }
        },
    ) { innerPadding ->
        Row(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            if (useRail) {
                NavigationRail {
                    tabs.forEach { tab ->
                        NavigationRailItem(
                            selected = selectedTab == tab,
                            onClick = {
                                if (tab == RootTab.ACCOUNT) {
                                    showAuthScreen = true
                                } else {
                                    selectedTab = tab
                                }
                            },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) },
                        )
                    }
                }
            }
            Box(modifier = Modifier.fillMaxSize()) {
                when (selectedTab) {
                    RootTab.HOME -> HomeScreen(
                        onOpenSavedOffline = {
                            mySpaceInitialTab = 2
                            selectedTab = RootTab.MY_SPACE
                        },
                        onOpenResubmit = { showResubmitDialog = true },
                        onOpenResource = { openResourceId = it },
                        onOpenLibrary = { selectedTab = RootTab.LIBRARY },
                        onOpenReview = {
                            if (RootTab.MANAGE in tabs) selectedTab = RootTab.MANAGE
                        },
                        onOpenAdmin = {
                            if (RootTab.MANAGE in tabs) selectedTab = RootTab.MANAGE
                        },
                    )
                    RootTab.LIBRARY -> LibraryScreen(onOpenResource = { openResourceId = it })
                    RootTab.MY_SPACE -> MySpaceScreen(
                        initialTab = mySpaceInitialTab,
                        onOpenResource = { openResourceId = it },
                        onOpenOfflineFile = { openResourceId = it.resourceId },
                        onUploadClick = {
                            if (auth?.user?.profile?.verificationStatus == ProfileVerificationStatus.REJECTED) {
                                showResubmitDialog = true
                            } else if (isActiveUser && !isOffline) {
                                showUploadDialog = true
                            }
                        },
                    )
                    RootTab.MANAGE -> {
                        if (auth?.user?.type == UserType.PLATFORM_ADMIN) {
                            AdminScreen()
                        } else {
                            ReviewScreen(onOpenResource = { openResourceId = it })
                        }
                    }
                    RootTab.PROFILE -> {
                        if (auth != null) {
                            ProfileScreen(
                                user = auth.user,
                                savedFiles = savedFiles,
                                onUpdateDisplayName = onUpdateDisplayName,
                                onToggleCrossCollege = onToggleCrossCollege,
                                onClearPreviewCache = onClearPreviewCache,
                                onSignOutClick = { showSignOutConfirm = true },
                                onOpenResubmitDialog = { showResubmitDialog = true },
                            )
                        }
                    }
                    RootTab.SAVED_OFFLINE, RootTab.ACCOUNT -> SavedOfflineScreen(
                        onOpenOfflineFile = { openResourceId = it.resourceId },
                    )
                }
            }
        }
    }
}
