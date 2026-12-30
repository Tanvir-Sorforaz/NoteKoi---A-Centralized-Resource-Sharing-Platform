package com.notekoi.feature.inbox

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.notekoi.core.database.DownloadedFileEntity
import com.notekoi.core.model.*
import com.notekoi.core.ui.components.pressScale
import com.notekoi.core.ui.components.rememberIsReducedMotionEnabled
import com.notekoi.core.ui.theme.LocalNoteKoiColors
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import com.notekoi.core.ui.theme.ThemeMode
import com.notekoi.core.ui.theme.noteKoiCardContainerColor
import java.text.SimpleDateFormat
import java.util.Locale

/**
 * Apple-inspired grouped-inset Profile & Settings screen.
 * Features a calm identity hero, Light/Dark/System appearance switcher with a
 * critically damped sliding pill, clean institutional context & role rows,
 * inline display name editor, animated storage breakdown, and clear Sign Out CTA.
 */
@Composable
fun ProfileScreen(
    user: MeResponse,
    savedFiles: List<DownloadedFileEntity> = emptyList(),
    themeMode: ThemeMode = ThemeMode.SYSTEM,
    onThemeModeChange: (ThemeMode) -> Unit = {},
    unreadNotificationCount: Int = 0,
    onNotificationClick: (() -> Unit)? = null,
    onUpdateDisplayName: (String) -> Unit,
    onClearPreviewCache: () -> Unit,
    onSignOutClick: () -> Unit,
    modifier: Modifier = Modifier,
    onOpenResubmitDialog: (() -> Unit)? = null,
) {
    var isEditingName by remember { mutableStateOf(false) }
    var editedName by remember(user.name) { mutableStateOf(user.name) }
    var nameSavedMessage by remember { mutableStateOf<String?>(null) }
    var cacheClearedMessage by remember { mutableStateOf<String?>(null) }
    val nameFocusRequester = remember { FocusRequester() }

    LaunchedEffect(isEditingName) {
        if (isEditingName) {
            nameFocusRequester.requestFocus()
        }
    }

    val profile = user.profile
    val isStudentOrCr = profile?.kind == "student"
    val isTeacher = profile?.kind == "teacher"
    val isPlatformAdmin = user.type == UserType.PLATFORM_ADMIN

    val standardFiles = remember(savedFiles) { savedFiles.filter { !it.isProtected } }
    val protectedFiles = remember(savedFiles) { savedFiles.filter { it.isProtected } }
    val standardBytes = remember(standardFiles) { standardFiles.sumOf { it.sizeBytes } }
    val protectedBytes = remember(protectedFiles) { protectedFiles.sumOf { it.sizeBytes } }
    val totalBytes = standardBytes + protectedBytes

    val standardMb = "%.1f".format(Locale.US, standardBytes / (1024.0 * 1024.0))
    val protectedMb = "%.1f".format(Locale.US, protectedBytes / (1024.0 * 1024.0))
    val totalMb = "%.1f".format(Locale.US, totalBytes / (1024.0 * 1024.0))

    val userInitials = remember(user.name) {
        user.name
            .split(" ")
            .mapNotNull { it.firstOrNull()?.uppercaseChar() }
            .take(2)
            .joinToString("")
            .ifEmpty { "NK" }
    }

    val isNameDirty = editedName.isNotBlank() && editedName.trim() != user.name
    val colors = MaterialTheme.colorScheme
    val extColors = LocalNoteKoiColors.current
    val reducedMotion = rememberIsReducedMotionEnabled()

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.background)
            .verticalScroll(rememberScrollState())
            .statusBarsPadding()
            .padding(horizontal = 16.dp),
    ) {
        Spacer(Modifier.height(12.dp))

        // Quiet Apple-style large title header with notification bell
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = "Profile",
                style = MaterialTheme.typography.headlineLarge.copy(
                    fontWeight = FontWeight.Bold,
                    letterSpacing = (-0.5).sp,
                ),
                color = colors.onBackground,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            if (onNotificationClick != null) {
                val bellInteraction = remember { MutableInteractionSource() }
                Box(contentAlignment = Alignment.TopEnd) {
                    Surface(
                        onClick = onNotificationClick,
                        interactionSource = bellInteraction,
                        shape = CircleShape,
                        color = noteKoiCardContainerColor(),
                        border = BorderStroke(0.5.dp, colors.outlineVariant.copy(alpha = 0.8f)),
                        modifier = Modifier
                            .size(48.dp)
                            .pressScale(bellInteraction),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Outlined.Notifications,
                                contentDescription = if (unreadNotificationCount > 0) {
                                    "Inbox, $unreadNotificationCount unread"
                                } else {
                                    "Inbox"
                                },
                                tint = colors.onSurface,
                                modifier = Modifier.size(22.dp),
                            )
                        }
                    }
                    if (unreadNotificationCount > 0) {
                        Box(
                            modifier = Modifier
                                .padding(top = 8.dp, end = 9.dp)
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(colors.error),
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        // 1. Identity Hero Card (centered-clean or balanced horizontal — crisp, borderless elevation feel)
        ProfileGroupedCard {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 18.dp, vertical = 18.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                // Soft indigo avatar with subtle ring
                Surface(
                    shape = CircleShape,
                    color = colors.primaryContainer,
                    modifier = Modifier.size(64.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = userInitials,
                            style = MaterialTheme.typography.headlineSmall.copy(
                                fontWeight = FontWeight.Bold,
                                color = colors.onPrimaryContainer,
                            ),
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        Text(
                            text = user.name,
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                letterSpacing = (-0.3).sp,
                            ),
                            color = colors.onSurface,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        IconButton(
                            onClick = {
                                if (isEditingName) {
                                    isEditingName = false
                                    editedName = user.name
                                } else {
                                    editedName = user.name
                                    nameSavedMessage = null
                                    isEditingName = true
                                }
                            },
                            modifier = Modifier.size(48.dp),
                        ) {
                            Icon(
                                imageVector = if (isEditingName) Icons.Outlined.Close else Icons.Outlined.Edit,
                                contentDescription = if (isEditingName) "Cancel editing name" else "Edit display name",
                                tint = colors.onSurfaceVariant,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }
                    Text(
                        text = user.email,
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )

                    // Compact soft semantic pills
                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.padding(top = 6.dp),
                    ) {
                        val status = profile?.verificationStatus ?: ProfileVerificationStatus.PENDING_VERIFICATION
                        when (status) {
                            ProfileVerificationStatus.ACTIVE -> {
                                SoftBadgePill(
                                    text = "Verified",
                                    icon = Icons.Outlined.Verified,
                                    containerColor = extColors.successContainer,
                                    contentColor = extColors.onSuccessContainer,
                                )
                            }
                            ProfileVerificationStatus.PENDING_VERIFICATION -> {
                                SoftBadgePill(
                                    text = "Pending",
                                    icon = Icons.Outlined.Schedule,
                                    containerColor = extColors.warningContainer,
                                    contentColor = extColors.onWarningContainer,
                                )
                            }
                            ProfileVerificationStatus.REJECTED -> {
                                SoftBadgePill(
                                    text = "Rejected",
                                    icon = Icons.Outlined.ErrorOutline,
                                    containerColor = colors.errorContainer,
                                    contentColor = colors.onErrorContainer,
                                )
                            }
                        }

                        SoftBadgePill(
                            text = user.type.name.replace("_", " ").lowercase()
                                .replaceFirstChar { it.uppercase() },
                            containerColor = colors.primaryContainer,
                            contentColor = colors.onPrimaryContainer,
                        )
                    }
                }
            }

            // Inline Display Name Editor (revealed by tapping the pen icon)
            AnimatedVisibility(
                visible = isEditingName,
                enter = if (reducedMotion) fadeIn(snap()) else fadeIn() + expandVertically(),
                exit = if (reducedMotion) fadeOut(snap()) else fadeOut() + shrinkVertically(),
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    InsetDivider()
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        TextField(
                            value = editedName,
                            onValueChange = { editedName = it },
                            placeholder = { Text("Display name") },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(
                                onDone = {
                                    if (isNameDirty) {
                                        onUpdateDisplayName(editedName.trim())
                                        isEditingName = false
                                        nameSavedMessage = "Display name updated"
                                    }
                                },
                            ),
                            colors = TextFieldDefaults.colors(
                                focusedContainerColor = colors.surfaceContainerHigh,
                                unfocusedContainerColor = colors.surfaceContainerHigh,
                                focusedIndicatorColor = Color.Transparent,
                                unfocusedIndicatorColor = Color.Transparent,
                                disabledIndicatorColor = Color.Transparent,
                                focusedTextColor = colors.onSurface,
                                unfocusedTextColor = colors.onSurface,
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .focusRequester(nameFocusRequester),
                        )
                        val saveInteraction = remember { MutableInteractionSource() }
                        Button(
                            onClick = {
                                if (isNameDirty) {
                                    onUpdateDisplayName(editedName.trim())
                                    isEditingName = false
                                    nameSavedMessage = "Display name updated"
                                }
                            },
                            enabled = isNameDirty,
                            interactionSource = saveInteraction,
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = colors.primary,
                                contentColor = colors.onPrimary,
                                disabledContainerColor = colors.surfaceContainerHigh,
                                disabledContentColor = colors.onSurfaceVariant.copy(alpha = 0.6f),
                            ),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                            modifier = Modifier
                                .defaultMinSize(minHeight = 52.dp)
                                .pressScale(saveInteraction),
                        ) {
                            Text(
                                text = "Save",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                            )
                        }
                    }
                }
            }

            // Quiet confirmation after saving display name
            AnimatedVisibility(
                visible = !isEditingName && nameSavedMessage != null,
                enter = if (reducedMotion) fadeIn(snap()) else fadeIn() + expandVertically(),
                exit = if (reducedMotion) fadeOut(snap()) else fadeOut() + shrinkVertically(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 18.dp, end = 18.dp, bottom = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.CheckCircle,
                        contentDescription = null,
                        tint = extColors.onSuccessContainer,
                        modifier = Modifier.size(16.dp),
                    )
                    Text(
                        text = nameSavedMessage.orEmpty(),
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                        color = extColors.onSuccessContainer,
                    )
                }
            }

            // Rejection banner seamlessly nested when needed
            if (profile?.verificationStatus == ProfileVerificationStatus.REJECTED) {
                InsetDivider()
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(colors.errorContainer.copy(alpha = 0.55f))
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Text(
                        text = "Verification rejected: ${profile.rejectedReason ?: "Invalid credentials"}",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = colors.onErrorContainer,
                    )
                    if (onOpenResubmitDialog != null) {
                        Button(
                            onClick = onOpenResubmitDialog,
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = colors.error,
                                contentColor = colors.onError,
                            ),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                        ) {
                            Text(
                                text = "Edit & Resubmit",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                            )
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(22.dp))

        // 2. Appearance Section — Light / Dark / System segmented pill control
        ProfileSectionHeader("Appearance")
        Spacer(Modifier.height(8.dp))
        ProfileGroupedCard {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    ProfileIconTile(
                        icon = if (extColors.isDark) Icons.Outlined.DarkMode else Icons.Outlined.LightMode,
                        containerColor = colors.primaryContainer,
                        contentColor = colors.onPrimaryContainer,
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Color theme",
                            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                            color = colors.onSurface,
                        )
                        Text(
                            text = when (themeMode) {
                                ThemeMode.SYSTEM -> "Matches your device setting"
                                ThemeMode.LIGHT -> "Bright warm paper surfaces"
                                ThemeMode.DARK -> "Deep slate for night reading"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.onSurfaceVariant,
                        )
                    }
                }

                ThemeModeSegmentedControl(
                    selectedMode = themeMode,
                    onSelectMode = onThemeModeChange,
                    reducedMotion = reducedMotion,
                )
            }
        }

        Spacer(Modifier.height(22.dp))

        // 3. Institutional Context Section
        ProfileSectionHeader("Institutional context")
        Spacer(Modifier.height(8.dp))
        ProfileGroupedCard {
            val collegeValue = if (isPlatformAdmin) "Global Platform" else (profile?.college?.name ?: "NoteKoi College")
            ProfileInfoRow(
                icon = Icons.Outlined.AccountBalance,
                label = "College",
                value = collegeValue,
            )

            if (isTeacher) {
                InsetDivider()
                val deptList = profile?.departments?.joinToString { it.name }?.ifEmpty { null }
                ProfileInfoRow(
                    icon = Icons.Outlined.Apartment,
                    label = "Departments",
                    value = deptList ?: profile?.department?.name ?: "All Departments",
                )
            } else if (isStudentOrCr) {
                profile?.department?.name?.let { dept ->
                    InsetDivider()
                    ProfileInfoRow(
                        icon = Icons.Outlined.Apartment,
                        label = "Department",
                        value = dept,
                    )
                }
                profile?.session?.name?.let { session ->
                    InsetDivider()
                    ProfileInfoRow(
                        icon = Icons.Outlined.CalendarToday,
                        label = "Session",
                        value = session,
                    )
                }
                profile?.regNo?.let { reg ->
                    InsetDivider()
                    ProfileInfoRow(
                        icon = Icons.Outlined.Badge,
                        label = "Registration no",
                        value = reg,
                        isMono = true,
                    )
                }
            }
        }

        // 4. Active Governance Roles Section (if any)
        if (user.roles.isNotEmpty()) {
            Spacer(Modifier.height(22.dp))
            ProfileSectionHeader("Governance roles (${user.roles.size})")
            Spacer(Modifier.height(8.dp))
            ProfileGroupedCard {
                user.roles.forEachIndexed { index, role ->
                    if (index > 0) InsetDivider()
                    val scopeParts = listOfNotNull(
                        role.college?.name,
                        role.department?.name,
                        role.session?.name,
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        ProfileIconTile(
                            icon = Icons.Outlined.Shield,
                            containerColor = colors.tertiaryContainer,
                            contentColor = colors.onTertiaryContainer,
                        )
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(
                                text = formatRoleTitle(role.role.name),
                                style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                color = colors.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = if (scopeParts.isNotEmpty()) scopeParts.joinToString(" · ") else "Global Scope",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        role.expiresAt?.let { exp ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = colors.surfaceContainerHigh,
                            ) {
                                Text(
                                    text = formatExpiryLabel(exp),
                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Medium),
                                    color = colors.onSurfaceVariant,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(22.dp))

        // 5. Offline Storage Section
        ProfileSectionHeader("Storage")
        Spacer(Modifier.height(8.dp))
        ProfileGroupedCard {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        ProfileIconTile(
                            icon = Icons.Outlined.Storage,
                            containerColor = colors.surfaceContainerHigh,
                            contentColor = colors.onSurface,
                        )
                        Column {
                            Text(
                                text = "Offline storage",
                                style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                color = colors.onSurface,
                            )
                            Text(
                                text = "${savedFiles.size} saved ${if (savedFiles.size == 1) "file" else "files"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = colors.onSurfaceVariant,
                            )
                        }
                    }

                    Text(
                        text = "$totalMb MB",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.Bold,
                            letterSpacing = (-0.3).sp,
                        ),
                        color = colors.onSurface,
                    )
                }

                // Animated dual-segment rounded bar
                val targetStandard = if (totalBytes > 0) (standardBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f) else 0f
                val targetProtected = if (totalBytes > 0) (protectedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f) else 0f
                val animatedStandard by animateFloatAsState(
                    targetValue = targetStandard,
                    animationSpec = if (reducedMotion) snap() else spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow),
                    label = "standard_storage_fill",
                )
                val animatedProtected by animateFloatAsState(
                    targetValue = targetProtected,
                    animationSpec = if (reducedMotion) snap() else spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow),
                    label = "protected_storage_fill",
                )

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(colors.surfaceContainerHigh),
                ) {
                    Row(modifier = Modifier.fillMaxSize()) {
                        if (animatedStandard > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(animatedStandard)
                                    .background(colors.primary),
                            )
                        }
                        if (animatedProtected > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(animatedProtected)
                                    .background(colors.tertiary),
                            )
                        }
                        val remaining = (1f - animatedStandard - animatedProtected).coerceAtLeast(0f)
                        if (remaining > 0f) {
                            Spacer(modifier = Modifier.weight(remaining))
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    StorageLegendDot(
                        color = colors.primary,
                        label = "Standard · $standardMb MB (${standardFiles.size})",
                    )
                    StorageLegendDot(
                        color = colors.tertiary,
                        label = "Protected · $protectedMb MB (${protectedFiles.size})",
                    )
                }
            }

            InsetDivider()

            val clearInteraction = remember { MutableInteractionSource() }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp)
                    .clickable(
                        interactionSource = clearInteraction,
                        indication = ripple(),
                        role = Role.Button,
                    ) {
                        onClearPreviewCache()
                        cacheClearedMessage = "Preview cache cleared"
                    }
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.CleaningServices,
                        contentDescription = null,
                        tint = colors.primary,
                        modifier = Modifier.size(20.dp),
                    )
                    Text(
                        text = cacheClearedMessage ?: "Clear preview cache",
                        style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
                        color = if (cacheClearedMessage != null) extColors.onSuccessContainer else colors.primary,
                    )
                }
                Icon(
                    imageVector = if (cacheClearedMessage != null) Icons.Outlined.Check else Icons.Outlined.ChevronRight,
                    contentDescription = null,
                    tint = if (cacheClearedMessage != null) extColors.onSuccessContainer else colors.onSurfaceVariant,
                    modifier = Modifier.size(20.dp),
                )
            }
        }

        Spacer(Modifier.height(22.dp))

        // 7. Sign Out Action (distinct soft-destructive pill card)
        val signOutInteraction = remember { MutableInteractionSource() }
        Surface(
            onClick = onSignOutClick,
            interactionSource = signOutInteraction,
            shape = RoundedCornerShape(18.dp),
            color = colors.errorContainer,
            contentColor = colors.onErrorContainer,
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 54.dp)
                .pressScale(signOutInteraction),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.Logout,
                    contentDescription = null,
                    modifier = Modifier.size(20.dp),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "Sign out",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                )
            }
        }

        // Generous bottom clearance so Sign Out scrolls cleanly above the floating glass bottom bar
        Spacer(
            modifier = Modifier
                .navigationBarsPadding()
                .height(116.dp),
        )
    }
}

// =============================================================================
// Theme Mode Sliding Segmented Control (Apple-style spring thumb + haptics)
// =============================================================================

@Composable
private fun ThemeModeSegmentedControl(
    selectedMode: ThemeMode,
    onSelectMode: (ThemeMode) -> Unit,
    reducedMotion: Boolean,
) {
    val colors = MaterialTheme.colorScheme
    val haptic = LocalHapticFeedback.current
    val modes = ThemeMode.entries
    val selectedIndex = modes.indexOf(selectedMode).coerceAtLeast(0)

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(colors.surfaceContainerHigh)
            .padding(4.dp),
    ) {
        val segmentWidth = maxWidth / modes.size
        val indicatorOffset by animateDpAsState(
            targetValue = segmentWidth * selectedIndex,
            animationSpec = if (reducedMotion) {
                snap()
            } else {
                spring(
                    dampingRatio = Spring.DampingRatioNoBouncy,
                    stiffness = Spring.StiffnessMedium,
                )
            },
            label = "theme_segment_thumb",
        )

        // Sliding active thumb
        Box(
            modifier = Modifier
                .offset(x = indicatorOffset)
                .width(segmentWidth)
                .height(44.dp)
                .shadow(
                    elevation = 2.dp,
                    shape = RoundedCornerShape(10.dp),
                    ambientColor = Color.Black.copy(alpha = 0.08f),
                    spotColor = Color.Black.copy(alpha = 0.08f),
                )
                .clip(RoundedCornerShape(10.dp))
                .background(noteKoiCardContainerColor()),
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            modes.forEach { mode ->
                val isSelected = mode == selectedMode
                val icon = when (mode) {
                    ThemeMode.SYSTEM -> Icons.Outlined.Contrast
                    ThemeMode.LIGHT -> Icons.Outlined.LightMode
                    ThemeMode.DARK -> Icons.Outlined.DarkMode
                }
                val contentColor by animateColorAsState(
                    targetValue = if (isSelected) colors.onSurface else colors.onSurfaceVariant,
                    animationSpec = if (reducedMotion) snap() else tween(150),
                    label = "theme_segment_color_${mode.storageKey}",
                )
                val interactionSource = remember { MutableInteractionSource() }

                Row(
                    modifier = Modifier
                        .weight(1f)
                        .height(44.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .semantics {
                            selected = isSelected
                            contentDescription = "${mode.label} theme"
                        }
                        .clickable(
                            interactionSource = interactionSource,
                            indication = null,
                            role = Role.RadioButton,
                        ) {
                            if (mode != selectedMode) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelectMode(mode)
                            }
                        },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = contentColor,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = mode.label,
                        style = MaterialTheme.typography.labelLarge.copy(
                            fontSize = 13.sp,
                            fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Medium,
                        ),
                        color = contentColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

// =============================================================================
// Grouped-Inset Building Blocks
// =============================================================================

@Composable
private fun ProfileSectionHeader(text: String) {
    Text(
        text = text.uppercase(Locale.US),
        style = MaterialTheme.typography.labelMedium.copy(
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.6.sp,
        ),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(horizontal = 6.dp),
    )
}

@Composable
private fun ProfileGroupedCard(
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val ext = LocalNoteKoiColors.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = noteKoiCardContainerColor(),
        border = if (ext.isDark) {
            BorderStroke(0.5.dp, colors.outlineVariant.copy(alpha = 0.7f))
        } else {
            BorderStroke(0.5.dp, colors.outlineVariant.copy(alpha = 0.9f))
        },
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(content = content)
    }
}

@Composable
private fun InsetDivider() {
    HorizontalDivider(
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.65f),
        thickness = 0.5.dp,
        modifier = Modifier.padding(start = 16.dp),
    )
}

@Composable
private fun ProfileIconTile(
    icon: ImageVector,
    containerColor: Color,
    contentColor: Color,
) {
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(9.dp))
            .background(containerColor),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = contentColor,
            modifier = Modifier.size(18.dp),
        )
    }
}

@Composable
private fun SoftBadgePill(
    text: String,
    containerColor: Color,
    contentColor: Color,
    icon: ImageVector? = null,
) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = containerColor,
        contentColor = contentColor,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        ) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    modifier = Modifier.size(13.dp),
                )
            }
            Text(
                text = text,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun ProfileInfoRow(
    icon: ImageVector,
    label: String,
    value: String,
    isMono: Boolean = false,
) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 52.dp)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = colors.onSurfaceVariant,
                modifier = Modifier.size(18.dp),
            )
            Text(
                text = label,
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onSurfaceVariant,
            )
        }
        Spacer(Modifier.width(12.dp))
        Text(
            text = value,
            style = if (isMono) {
                NoteKoiMonoStyle.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            } else {
                MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold)
            },
            color = colors.onSurface,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun StorageLegendDot(
    color: Color,
    label: String,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(color),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

private fun formatRoleTitle(raw: String): String =
    raw.split("_")
        .joinToString(" ") { word ->
            if (word.equals("CR", ignoreCase = true)) "CR"
            else word.lowercase(Locale.US).replaceFirstChar { it.uppercase() }
        }

private fun formatExpiryLabel(raw: String): String {
    return runCatching {
        val parser = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val formatter = SimpleDateFormat("MMM d, yyyy", Locale.US)
        val date = parser.parse(raw.take(10)) ?: return "Exp $raw"
        "Exp ${formatter.format(date)}"
    }.getOrDefault("Exp $raw")
}

// ---------------------------------------------------------------------------
// Previews
// ---------------------------------------------------------------------------

private val sampleUserStudentCr = MeResponse(
    id = "u1",
    name = "Arafat Rahman",
    email = "arafat.cse@notekoi.local",
    type = UserType.STUDENT,
    accountStatus = AccountStatus.ACTIVE,
    profile = UserProfileView(
        kind = "student",
        id = "p1",
        college = EntityRef("col1", "Faridpur Engineering College"),
        department = EntityRef("d1", "CSE Department"),
        session = EntityRef("s1", "CSE 2022-23"),
        regNo = "2022331045",
        includeOtherColleges = true,
        verificationStatus = ProfileVerificationStatus.ACTIVE,
    ),
    roles = listOf(
        PublicRole(
            id = "r1",
            role = UserRoleType.CR,
            scope = RoleScope.DEPARTMENT_SESSION,
            college = EntityRef("col1", "Faridpur Engineering College"),
            department = EntityRef("d1", "CSE Department"),
            session = EntityRef("s1", "CSE 2022-23"),
            expiresAt = "2027-06-30",
        ),
    ),
)

private val sampleUserTeacher = MeResponse(
    id = "u2",
    name = "Dr. Farhana Ahmed",
    email = "farhana.teacher@notekoi.local",
    type = UserType.TEACHER,
    accountStatus = AccountStatus.ACTIVE,
    profile = UserProfileView(
        kind = "teacher",
        id = "p2",
        college = EntityRef("col1", "Faridpur Engineering College"),
        departments = listOf(
            EntityRef("d1", "CSE"),
            EntityRef("d2", "EEE"),
        ),
        verificationStatus = ProfileVerificationStatus.ACTIVE,
    ),
    roles = listOf(
        PublicRole(
            id = "r2",
            role = UserRoleType.SUB_ADMIN,
            scope = RoleScope.COLLEGE,
            college = EntityRef("col1", "Faridpur Engineering College"),
            expiresAt = "2027-01-01",
        ),
    ),
)

@Preview(name = "Profile - Light", showBackground = true, widthDp = 390, heightDp = 960)
@Composable
private fun ProfileIdentityStudentCrPreview() {
    NoteKoiTheme(darkTheme = false) {
        ProfileScreen(
            user = sampleUserStudentCr,
            savedFiles = emptyList(),
            themeMode = ThemeMode.LIGHT,
            onUpdateDisplayName = {},
            onClearPreviewCache = {},
            onSignOutClick = {},
        )
    }
}

@Preview(name = "Profile - Dark", showBackground = true, widthDp = 390, heightDp = 960)
@Composable
private fun ProfileIdentityTeacherDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        ProfileScreen(
            user = sampleUserTeacher,
            savedFiles = emptyList(),
            themeMode = ThemeMode.DARK,
            onUpdateDisplayName = {},
            onClearPreviewCache = {},
            onSignOutClick = {},
        )
    }
}
