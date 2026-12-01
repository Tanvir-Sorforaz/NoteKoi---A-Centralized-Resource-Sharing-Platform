package com.notekoi.feature.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.noteKoiCardContainerColor
import java.time.LocalDate

private val ISO_DATE_REGEX = Regex("""^\d{4}-\d{2}-\d{2}$""")

fun isValidIsoDate(value: String): Boolean {
    if (!ISO_DATE_REGEX.matches(value)) return false
    return runCatching { LocalDate.parse(value) }.isSuccess
}

/**
 * Pure validation helper for Platform Admin resource override.
 * Returns null if valid, or a human-readable error message.
 */
fun validateAdminOverride(
    justification: String,
    originalTitle: String,
    newTitle: String,
    originalDescription: String?,
    newDescription: String?,
    originalTags: List<String>,
    newTags: List<String>,
    originalResourceType: String,
    newResourceType: String,
    originalAudience: String,
    newAudience: String,
    originalState: String,
    newState: String,
): String? {
    val trimmedJust = justification.trim()
    if (trimmedJust.length < 10) {
        return "Justification must be at least 10 characters"
    }
    if (trimmedJust.length > 1000) {
        return "Justification must be at most 1000 characters"
    }
    val trimmedTitle = newTitle.trim()
    if (trimmedTitle.length < 3) {
        return "Title must be at least 3 characters"
    }
    if (trimmedTitle.length > 200) {
        return "Title must be at most 200 characters"
    }

    val normOrigDesc = originalDescription?.trim().orEmpty()
    val normNewDesc = newDescription?.trim().orEmpty()
    val normOrigTags = originalTags.map { it.trim() }.filter { it.isNotEmpty() }
    val normNewTags = newTags.map { it.trim() }.filter { it.isNotEmpty() }

    val hasChanges = trimmedTitle != originalTitle.trim() ||
        normNewDesc != normOrigDesc ||
        normNewTags != normOrigTags ||
        newResourceType.trim() != originalResourceType.trim() ||
        newAudience.trim() != originalAudience.trim() ||
        newState.trim() != originalState.trim()

    if (!hasChanges) {
        return "Change at least one resource field to override"
    }
    return null
}

/**
 * Pure validation helper for Sub Admin appointment (standard & emergency replacement).
 * Returns null if valid, or a human-readable error message.
 */
fun validateEmergencySubAdmin(
    emergency: Boolean,
    reason: String,
    expiresAt: String? = null,
): String? {
    val trimmedReason = reason.trim()
    if (emergency && trimmedReason.length < 5) {
        return "Emergency replacement requires a justification of at least 5 characters"
    }
    if (trimmedReason.length > 500) {
        return "Justification must be at most 500 characters"
    }
    val trimmedExpiry = expiresAt?.trim().orEmpty()
    if (trimmedExpiry.isNotEmpty() && !isValidIsoDate(trimmedExpiry)) {
        return "Expiry date must use YYYY-MM-DD format"
    }
    return null
}

/**
 * Pure validation helper for session start/end dates (`YYYY-MM-DD`, optional).
 * Returns null if valid, or a human-readable error message.
 */
fun validateSessionDates(
    startDate: String?,
    endDate: String?,
): String? {
    val start = startDate?.trim().orEmpty()
    val end = endDate?.trim().orEmpty()

    if (start.isNotEmpty() && !isValidIsoDate(start)) {
        return "Start date must be a valid YYYY-MM-DD date"
    }
    if (end.isNotEmpty() && !isValidIsoDate(end)) {
        return "End date must be a valid YYYY-MM-DD date"
    }
    if (start.isNotEmpty() && end.isNotEmpty()) {
        val parsedStart = LocalDate.parse(start)
        val parsedEnd = LocalDate.parse(end)
        if (parsedEnd.isBefore(parsedStart)) {
            return "End date must be on or after start date"
        }
    }
    return null
}

fun formatUptime(seconds: Long): String {
    if (seconds <= 0) return "0s"
    val days = seconds / 86400
    val hours = (seconds % 86400) / 3600
    val mins = (seconds % 3600) / 60
    val secs = seconds % 60
    return buildList {
        if (days > 0) add("${days}d")
        if (hours > 0) add("${hours}h")
        if (mins > 0) add("${mins}m")
        if (isEmpty()) add("${secs}s")
    }.joinToString(" ")
}

fun formatAdminShortDate(iso: String?): String = iso?.take(10) ?: "—"

@Composable
fun AdminCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(
        shape = RoundedCornerShape(20.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = noteKoiCardContainerColor()),
        modifier = modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            content = content,
        )
    }
}

@Composable
fun AdminStatusFilterRow(
    selectedStatus: String, // "active" | "all"
    onSelectStatus: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    AdminFilterChipRow(
        options = listOf(
            "active" to "Active",
            "all" to "All",
        ),
        selectedKey = selectedStatus,
        onSelect = onSelectStatus,
        modifier = modifier,
    )
}

@Composable
fun AdminFilterChipRow(
    options: List<Pair<String, String>>,
    selectedKey: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        options.forEach { (key, label) ->
            FilterChip(
                selected = selectedKey == key,
                onClick = { onSelect(key) },
                label = {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelLarge.copy(
                            fontWeight = if (selectedKey == key) FontWeight.Bold else FontWeight.Medium,
                        ),
                    )
                },
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            )
        }
    }
}

@Composable
fun AdminSearchField(
    query: String,
    onQueryChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
) {
    OutlinedTextField(
        value = query,
        onValueChange = onQueryChange,
        placeholder = {
            Text(
                text = placeholder,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        },
        leadingIcon = {
            Icon(
                imageVector = Icons.Outlined.Search,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        },
        trailingIcon = {
            if (query.isNotEmpty()) {
                IconButton(
                    onClick = { onQueryChange("") },
                    modifier = Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp),
                ) {
                    Icon(Icons.Outlined.Clear, contentDescription = "Clear search")
                }
            }
        },
        singleLine = true,
        shape = RoundedCornerShape(14.dp),
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp),
    )
}

@Composable
fun AdminPillBadge(
    text: String,
    containerColor: Color,
    contentColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        color = containerColor,
        contentColor = contentColor,
        shape = RoundedCornerShape(999.dp),
        modifier = modifier,
    ) {
        Text(
            text = text,
            style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}

@Composable
fun AdminConfirmDeleteDialog(
    title: String,
    message: String,
    confirmLabel: String = "Deactivate",
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(24.dp),
        title = {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
            )
        },
        text = {
            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.error,
                    contentColor = MaterialTheme.colorScheme.onError,
                ),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Text(confirmLabel)
            }
        },
        dismissButton = {
            TextButton(
                onClick = onDismiss,
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            ) {
                Text("Cancel")
            }
        },
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AdminJustificationSheet(
    title: String,
    description: String,
    confirmLabel: String,
    isDestructive: Boolean = true,
    minLength: Int = 10,
    maxLength: Int = 1000,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var justification by remember { mutableStateOf("") }
    val trimmedLength = justification.trim().length
    val isValid = trimmedLength in minLength..maxLength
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
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = description,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            OutlinedTextField(
                value = justification,
                onValueChange = { if (it.length <= maxLength) justification = it },
                label = { Text("Audit Justification (required)") },
                placeholder = { Text("Describe why this Platform Admin action is necessary...") },
                minLines = 3,
                maxLines = 6,
                shape = RoundedCornerShape(16.dp),
                isError = justification.isNotEmpty() && !isValid,
                supportingText = {
                    Text(
                        text = if (trimmedLength < minLength) {
                            "Minimum $minLength characters required ($trimmedLength / $maxLength)"
                        } else {
                            "$trimmedLength / $maxLength characters · Recorded in immutable Audit Logs"
                        },
                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                    )
                },
                modifier = Modifier.fillMaxWidth(),
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
                Button(
                    onClick = { onConfirm(justification.trim()) },
                    enabled = isValid,
                    shape = RoundedCornerShape(999.dp),
                    colors = if (isDestructive) {
                        ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.error,
                            contentColor = MaterialTheme.colorScheme.onError,
                        )
                    } else {
                        ButtonDefaults.buttonColors()
                    },
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 48.dp),
                ) {
                    Text(confirmLabel)
                }
            }
        }
    }
}
