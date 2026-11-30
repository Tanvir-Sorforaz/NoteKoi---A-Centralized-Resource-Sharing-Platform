package com.notekoi.feature.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.notekoi.core.database.DownloadedFileEntity
import com.notekoi.core.model.*
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.NoteKoiTheme
import java.util.Locale

// ---------------------------------------------------------------------------
// Stateful Profile & Settings Bottom Sheet
// ---------------------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileSettingsBottomSheet(
    user: MeResponse,
    savedFiles: List<DownloadedFileEntity> = emptyList(),
    onUpdateDisplayName: (String) -> Unit,
    onToggleCrossCollege: (Boolean) -> Unit,
    onClearPreviewCache: () -> Unit,
    onSignOutClick: () -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        dragHandle = { BottomSheetDefaults.DragHandle() },
    ) {
        ProfileSettingsContent(
            user = user,
            savedFiles = savedFiles,
            onUpdateDisplayName = onUpdateDisplayName,
            onToggleCrossCollege = onToggleCrossCollege,
            onClearPreviewCache = onClearPreviewCache,
            onSignOutClick = onSignOutClick,
            modifier = Modifier.padding(bottom = 32.dp),
        )
    }
}

// ---------------------------------------------------------------------------
// Stateless Profile & Settings Content
// ---------------------------------------------------------------------------

@Composable
fun ProfileSettingsContent(
    user: MeResponse,
    savedFiles: List<DownloadedFileEntity>,
    onUpdateDisplayName: (String) -> Unit,
    onToggleCrossCollege: (Boolean) -> Unit,
    onClearPreviewCache: () -> Unit,
    onSignOutClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var editedName by remember(user.name) { mutableStateOf(user.name) }
    var isSavingName by remember { mutableStateOf(false) }
    var cacheClearedMessage by remember { mutableStateOf<String?>(null) }

    val isStudentOrCr = user.profile?.kind == "student"
    val currentCrossCollege = user.profile?.includeOtherColleges == true
    var crossCollegeOptIn by remember(currentCrossCollege) { mutableStateOf(currentCrossCollege) }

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

    Column(
        modifier = modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            text = "Profile & settings",
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
        )

        // Profile Header Card (20dp rounded, 1dp border)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surfaceContainer,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                // Large Monogram Avatar (60dp)
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.primaryContainer,
                    modifier = Modifier.size(60.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = userInitials,
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                            ),
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = user.name,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = user.email,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )

                    // Role & Institutional Context
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.padding(top = 2.dp),
                    ) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.secondaryContainer,
                        ) {
                            Text(
                                text = user.type.name.replace("_", " "),
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSecondaryContainer,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                            )
                        }

                        val profile = user.profile
                        val institutionContext = when (profile?.kind) {
                            "student" -> "${profile.department?.name ?: ""} • ${profile.session?.name ?: ""}"
                            "teacher" -> "${profile.college.name} • ${profile.departments.size} dept(s)"
                            else -> user.type.name
                        }
                        Text(
                            text = institutionContext,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        // Editable Display Name Field
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = MaterialTheme.colorScheme.surfaceContainer,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "Display name",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    OutlinedTextField(
                        value = editedName,
                        onValueChange = { editedName = it },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f),
                    )
                    Button(
                        onClick = {
                            if (editedName.isNotBlank() && editedName != user.name) {
                                isSavingName = true
                                onUpdateDisplayName(editedName.trim())
                            }
                        },
                        enabled = editedName.isNotBlank() && editedName.trim() != user.name,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                    ) {
                        Text("Save")
                    }
                }
            }
        }

        // Student Cross-College Opt-In
        if (isStudentOrCr) {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(
                        modifier = Modifier.weight(1f).padding(end = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        Text(
                            text = "Include resources from other colleges",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        )
                        Text(
                            text = "Enables read-only access to approved study materials and notes from other colleges.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            lineHeight = 16.sp,
                        )
                    }

                    Switch(
                        checked = crossCollegeOptIn,
                        onCheckedChange = { checked ->
                            crossCollegeOptIn = checked
                            onToggleCrossCollege(checked)
                        },
                        modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                    )
                }
            }
        }

        // Local Offline Storage Card
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surfaceContainer,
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
                        text = "Local offline storage",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    )
                    Text(
                        text = "$totalMb MB",
                        style = NoteKoiMonoStyle.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary,
                    )
                }

                // Dual-color progress bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(MaterialTheme.colorScheme.surfaceContainerHighest),
                ) {
                    val standardRatio = if (totalBytes > 0) (standardBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f) else 0f
                    val protectedRatio = if (totalBytes > 0) (protectedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f) else 0f

                    Row(modifier = Modifier.fillMaxSize()) {
                        if (standardRatio > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(standardRatio)
                                    .background(MaterialTheme.colorScheme.primary),
                            )
                        }
                        if (protectedRatio > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(protectedRatio)
                                    .background(MaterialTheme.colorScheme.tertiary),
                            )
                        }
                        if (standardRatio == 0f && protectedRatio == 0f) {
                            Spacer(Modifier.fillMaxSize())
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "Standard: $standardMb MB (${standardFiles.size})",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        text = "Protected: $protectedMb MB (${protectedFiles.size})",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.tertiary,
                    )
                }

                OutlinedButton(
                    onClick = {
                        onClearPreviewCache()
                        cacheClearedMessage = "Temporary preview cache cleared"
                    },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.CleaningServices, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Clear preview cache", style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold))
                }

                if (cacheClearedMessage != null) {
                    Text(
                        text = cacheClearedMessage!!,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary,
                    )
                }
            }
        }

        // Sign Out Button (Error-tinted, 50dp height)
        Button(
            onClick = onSignOutClick,
            shape = RoundedCornerShape(999.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = MaterialTheme.colorScheme.errorContainer,
                contentColor = MaterialTheme.colorScheme.onErrorContainer,
            ),
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 50.dp),
        ) {
            Icon(Icons.AutoMirrored.Outlined.Logout, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(
                text = "Sign out",
                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
            )
        }
    }
}

// ---------------------------------------------------------------------------
// Sign-Out Protected Wipe Warning Confirmation Dialog
// ---------------------------------------------------------------------------

@Composable
fun SignOutConfirmDialog(
    onConfirmSignOut: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Warning,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(24.dp),
                )
                Text(
                    text = "Sign out of NoteKoi?",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.error,
                )
            }
        },
        text = {
            Text(
                text = "Signing out permanently deletes all encrypted Protected files stored offline and wipes your local Keystore key. Standard public files in Downloads/ remain untouched.",
                style = MaterialTheme.typography.bodyMedium,
                lineHeight = 20.sp,
            )
        },
        confirmButton = {
            Button(
                onClick = onConfirmSignOut,
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.error,
                    contentColor = MaterialTheme.colorScheme.onError,
                ),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Text(
                    text = "Sign out",
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                )
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Text(
                    text = "Cancel",
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.primary,
                )
            }
        },
    )
}

// ---------------------------------------------------------------------------
// 401 Session Revoked / Account Suspended Recovery Dialog
// ---------------------------------------------------------------------------

@Composable
fun SessionRevokedDialog(
    reason: String = "Your session was explicitly revoked on the server.",
    onSignInAgain: () -> Unit,
    onOpenSavedOffline: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onSignInAgain,
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.LockReset,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(24.dp),
                )
                Text(
                    text = "Session Revoked",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.error,
                )
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = MaterialTheme.colorScheme.errorContainer,
                ) {
                    Text(
                        text = "401",
                        style = NoteKoiMonoStyle.copy(fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onErrorContainer),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                }
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Normal sessions refresh automatically via rotating refresh tokens. However, $reason",
                    style = MaterialTheme.typography.bodyMedium,
                    lineHeight = 20.sp,
                )
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.errorContainer,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = "Any encrypted Protected offline files have been wiped for security.",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onErrorContainer,
                        modifier = Modifier.padding(10.dp),
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onSignInAgain,
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp),
            ) {
                Text(
                    text = "Sign in again",
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                )
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onOpenSavedOffline,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp),
            ) {
                Text(
                    text = "Read Saved offline files",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                )
            }
        },
    )
}

// ---------------------------------------------------------------------------
// Previews (Warm Paper Light)
// ---------------------------------------------------------------------------

private val previewUser = MeResponse(
    id = "u1",
    name = "Arafat Rahman",
    email = "arafat.cse@notekoi.local",
    type = UserType.STUDENT,
    accountStatus = AccountStatus.ACTIVE,
    profile = UserProfileView(
        kind = "student",
        id = "p1",
        college = EntityRef("col1", "Rajshahi College"),
        department = EntityRef("d1", "CSE"),
        session = EntityRef("s1", "CSE 2023-24"),
        regNo = "2303018",
        includeOtherColleges = true,
        verificationStatus = ProfileVerificationStatus.ACTIVE,
    ),
    roles = emptyList(),
)

private val previewSavedFiles = listOf(
    DownloadedFileEntity(
        resourceId = "r1",
        title = "Operating Systems Notes",
        courseName = "CSE-301 Operating Systems",
        versionNo = 1,
        isProtected = false,
        mimeType = "application/pdf",
        sizeBytes = 38_000_000L,
        savedAtEpochMs = 1732900000000L,
    ),
    DownloadedFileEntity(
        resourceId = "r2",
        title = "Database Systems Midterm",
        courseName = "CSE-302 Database Management",
        versionNo = 1,
        isProtected = true,
        mimeType = "application/pdf",
        sizeBytes = 24_000_000L,
        savedAtEpochMs = 1732900000000L,
    ),
)

@Preview(name = "Profile & Settings - Student Light (Warm Paper)", showBackground = true, widthDp = 390, heightDp = 844)
@Composable
private fun ProfileSettingsStudentLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        Surface(color = MaterialTheme.colorScheme.surface) {
            ProfileSettingsContent(
                user = previewUser,
                savedFiles = previewSavedFiles,
                onUpdateDisplayName = {},
                onToggleCrossCollege = {},
                onClearPreviewCache = {},
                onSignOutClick = {},
            )
        }
    }
}

@Preview(name = "Sign-Out Protected Wipe Dialog - Light", showBackground = true)
@Composable
private fun SignOutWipeDialogPreview() {
    NoteKoiTheme(darkTheme = false) {
        SignOutConfirmDialog(
            onConfirmSignOut = {},
            onDismiss = {},
        )
    }
}

@Preview(name = "Session Revoked (401) Recovery Dialog - Light", showBackground = true)
@Composable
private fun SessionRevokedDialogPreview() {
    NoteKoiTheme(darkTheme = false) {
        SessionRevokedDialog(
            onSignInAgain = {},
            onOpenSavedOffline = {},
        )
    }
}
