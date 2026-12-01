package com.notekoi.core.ui.theme

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.notekoi.core.ui.components.*

/**
 * Design System Component Gallery Content:
 * Displays all shared NoteKoi M3 components across typography, color swatches,
 * top app bar, status cards, continue reading cards, course cards, resource cards,
 * status badges, and the single extended "+ Upload" FAB.
 */
@Composable
fun NoteKoiDesignSystemGallery(
    modeName: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.background,
        contentColor = MaterialTheme.colorScheme.onBackground,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            // Gallery Header
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceContainerHigh)
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(
                    text = "NoteKoi Design System",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.primary,
                )
                Text(
                    text = "$modeName — Emerald Campus & Warm Paper (>=12sp floor, 48dp targets)",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            // 1. Color Palette Swatches
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "1. Color Tokens & Surface Ladder",
                    style = MaterialTheme.typography.titleMedium,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    PaletteSwatch(
                        name = "Emerald",
                        hex = "#146C43",
                        containerColor = MaterialTheme.colorScheme.primary,
                        textColor = MaterialTheme.colorScheme.onPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    PaletteSwatch(
                        name = "Terracotta",
                        hex = "#7D5236",
                        containerColor = MaterialTheme.colorScheme.secondary,
                        textColor = MaterialTheme.colorScheme.onSecondary,
                        modifier = Modifier.weight(1f),
                    )
                    PaletteSwatch(
                        name = "Amethyst",
                        hex = "#674FA3",
                        containerColor = MaterialTheme.colorScheme.tertiary,
                        textColor = MaterialTheme.colorScheme.onTertiary,
                        modifier = Modifier.weight(1f),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    SurfaceStepSwatch("Lowest", MaterialTheme.colorScheme.surfaceContainerLowest, Modifier.weight(1f))
                    SurfaceStepSwatch("Low", MaterialTheme.colorScheme.surfaceContainerLow, Modifier.weight(1f))
                    SurfaceStepSwatch("Base", MaterialTheme.colorScheme.surfaceContainer, Modifier.weight(1f))
                    SurfaceStepSwatch("High", MaterialTheme.colorScheme.surfaceContainerHigh, Modifier.weight(1f))
                    SurfaceStepSwatch("Highest", MaterialTheme.colorScheme.surfaceContainerHighest, Modifier.weight(1f))
                }
            }

            // 2. Top App Bar Sample
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "2. Top App Bar (Title, Search, Offline, Monogram Avatar)",
                    style = MaterialTheme.typography.titleMedium,
                )
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                ) {
                    NoteKoiTopAppBar(
                        title = "Home",
                        isOffline = true,
                        userInitials = "AR",
                        onSearchClick = {},
                        onProfileOrSignInClick = {},
                    )
                }
            }

            // 3. Actionable Status Cards
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "3. Actionable Status Cards (Tinted Containers, 22dp)",
                    style = MaterialTheme.typography.titleMedium,
                )
                NoteKoiActionStatusCard(
                    title = "You are offline",
                    subtitle = "Saved files — including encrypted Protected notes — remain readable offline.",
                    actionLabel = "Open Saved offline",
                    icon = Icons.Outlined.CloudOff,
                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                    onAction = {},
                )

                val extended = LocalNoteKoiColors.current
                NoteKoiActionStatusCard(
                    title = "Verification pending",
                    subtitle = "Your batch CR / Co-CR is reviewing your account. You can still browse Platform notes.",
                    actionLabel = "Browse Library",
                    icon = Icons.Outlined.HourglassTop,
                    containerColor = extended.warningContainer,
                    contentColor = extended.onWarningContainer,
                    onAction = {},
                )

                NoteKoiActionStatusCard(
                    title = "Profile verification rejected",
                    subtitle = "Registration number (2303018) did not match CSE 2023-24 batch sheet.",
                    actionLabel = "Edit & Resubmit",
                    icon = Icons.Outlined.ErrorOutline,
                    containerColor = MaterialTheme.colorScheme.errorContainer,
                    contentColor = MaterialTheme.colorScheme.onErrorContainer,
                    onAction = {},
                )
            }

            // 4. Continue Reading Cards
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "4. Continue Reading Cards (Horizontal Carousel, 238dp)",
                    style = MaterialTheme.typography.titleMedium,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    NoteKoiContinueReadingCard(
                        title = "Graph Algorithms — Sir's Slides",
                        courseLabel = "CSE-3101",
                        versionLabel = "v2 • PDF",
                        isProtected = true,
                        statusLabel = "Saved offline",
                        statusIcon = Icons.Outlined.DownloadDone,
                        onClick = {},
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            // 5. Course Card
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "5. Course Card (Mono code pill, Outfit title, 20dp)",
                    style = MaterialTheme.typography.titleMedium,
                )
                NoteKoiCourseCard(
                    codeLabel = "CSE-3101",
                    title = "Operating Systems & System Architecture",
                    subtitle = "Dr. Mahmudul Hasan • 18 files",
                    fileCount = 18,
                    onClick = {},
                )
            }

            // 6. Resource Cards
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "6. Resource Cards (File badge, mono stats, Protected pill)",
                    style = MaterialTheme.typography.titleMedium,
                )
                NoteKoiResourceCard(
                    title = "Operating Systems Lab Manual — Synchronization",
                    courseName = "CSE-3101",
                    uploaderName = "Arafat Rahman",
                    fileTypeBadge = "PDF",
                    monoMeta = "v1 • 4.2 MB",
                    isProtected = true,
                    statusLabel = "Approved",
                    statusIcon = Icons.Outlined.CheckCircle,
                    onClick = {},
                )

                NoteKoiResourceCard(
                    title = "DBMS Normalization Practice Sheet",
                    courseName = "CSE-3102",
                    uploaderName = "Arafat Rahman",
                    fileTypeBadge = "DOCX",
                    monoMeta = "v1 • 1.8 MB",
                    isProtected = false,
                    statusLabel = "Rejected",
                    statusIcon = Icons.Outlined.Error,
                    rejectionReason = "Scan is too blurry to read table schemas.",
                    onClick = {},
                )
            }

            // 7. Status Badges & Pills
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "7. Status Badges (Never icon-only, >=12sp floor)",
                    style = MaterialTheme.typography.titleMedium,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    ProtectedBadge()
                    NoteKoiStatusBadge(
                        label = "Saved offline",
                        icon = Icons.Outlined.DownloadDone,
                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    )
                    NoteKoiStatusBadge(
                        label = "Pending",
                        icon = Icons.Outlined.HourglassTop,
                        containerColor = LocalNoteKoiColors.current.warningContainer,
                        contentColor = LocalNoteKoiColors.current.onWarningContainer,
                    )
                }
            }

            // 8. Single Extended Upload FAB
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "8. Navigation Chrome & Single Extended '+ Upload' FAB",
                    style = MaterialTheme.typography.titleMedium,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NoteKoiUploadFab(onClick = {})
                }
            }
        }
    }
}

@Composable
private fun PaletteSwatch(
    name: String,
    hex: String,
    containerColor: Color,
    textColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        color = containerColor,
        contentColor = textColor,
        shape = RoundedCornerShape(12.dp),
        modifier = modifier.height(60.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(8.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Text(text = name, style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold))
            Text(text = hex, style = NoteKoiMonoStyle.copy(fontSize = 11.sp, lineHeight = 14.sp), color = textColor.copy(alpha = 0.85f))
        }
    }
}

@Composable
private fun SurfaceStepSwatch(
    name: String,
    color: Color,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(32.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(color)
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp)),
        )
        Text(
            text = name,
            style = NoteKoiMonoStyle.copy(fontSize = 10.sp, lineHeight = 12.sp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

// =============================================================================
// ANDROID STUDIO SPLIT PREVIEWS
// =============================================================================

@Preview(
    name = "Warm Paper (Light)",
    showBackground = true,
    widthDp = 390,
    heightDp = 1200,
)
@Composable
fun DesignSystemGalleryLightPreview() {
    NoteKoiTheme(darkTheme = false) {
        NoteKoiDesignSystemGallery(modeName = "Warm Paper (Light)")
    }
}

@Preview(
    name = "Pine Charcoal (Dark)",
    showBackground = true,
    widthDp = 390,
    heightDp = 1200,
)
@Composable
fun DesignSystemGalleryDarkPreview() {
    NoteKoiTheme(darkTheme = true) {
        NoteKoiDesignSystemGallery(modeName = "Pine Charcoal (Dark)")
    }
}
