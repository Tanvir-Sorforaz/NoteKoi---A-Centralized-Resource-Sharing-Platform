package com.notekoi.feature.review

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
import com.notekoi.core.model.AudienceType
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceState
import com.notekoi.core.model.UploaderType
import com.notekoi.core.network.EscalationItem
import com.notekoi.core.ui.theme.NoteKoiMonoStyle
import com.notekoi.core.ui.theme.noteKoiCardContainerColor
import java.util.Locale

/**
 * Pure eligibility filter for CR Bulk Promote:
 * Accepts strictly STUDENT-uploaded, APPROVED, COLLEGE-audience resources belonging
 * to the CR's exact (collegeId, departmentId, sessionId) batch.
 */
fun filterEligibleBulkPromoteResources(
    items: List<ResourceListItem>,
    crCollegeId: String?,
    crDepartmentId: String?,
    crSessionId: String?,
): List<ResourceListItem> {
    if (crCollegeId.isNullOrBlank() || crDepartmentId.isNullOrBlank() || crSessionId.isNullOrBlank()) {
        return emptyList()
    }
    return items.filter { item ->
        val itemSessionId = item.sessionId ?: item.session?.id
        item.state == ResourceState.APPROVED &&
            item.audience == AudienceType.COLLEGE &&
            item.uploaderType == UploaderType.STUDENT &&
            item.collegeId == crCollegeId &&
            item.department.id == crDepartmentId &&
            itemSessionId == crSessionId
    }
}

enum class EscalationKind {
    REPORT,
    DELETION_REQUEST,
}

data class EscalationDecisionSpec(
    val kind: EscalationKind,
    val primaryLabel: String,
    val primaryDecision: String,
    val secondaryLabel: String,
    val secondaryDecision: String,
)

fun escalationDecisionSpecFor(escalation: EscalationItem): EscalationDecisionSpec =
    if (escalation.deletionRequestId != null && escalation.reportId == null) {
        EscalationDecisionSpec(
            kind = EscalationKind.DELETION_REQUEST,
            primaryLabel = "Approve Delete",
            primaryDecision = "APPROVED",
            secondaryLabel = "Deny",
            secondaryDecision = "DENIED",
        )
    } else {
        EscalationDecisionSpec(
            kind = EscalationKind.REPORT,
            primaryLabel = "Resolve",
            primaryDecision = "RESOLVED",
            secondaryLabel = "Dismiss",
            secondaryDecision = "DISMISSED",
        )
    }

fun formatFileSize(bytes: Long?): String {
    if (bytes == null || bytes <= 0) return "—"
    if (bytes < 1024) return "$bytes B"
    val kb = bytes.toDouble() / 1024.0
    if (kb < 1024) return String.format(Locale.US, "%.1f KB", kb)
    val mb = kb / 1024.0
    return String.format(Locale.US, "%.1f MB", mb)
}

fun fileBadgeFor(mimeType: String?, resourceType: String): String = when (mimeType) {
    "application/pdf" -> "PDF"
    "image/png" -> "PNG"
    "image/jpeg" -> "JPG"
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document" -> "DOCX"
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation" -> "PPTX"
    else -> resourceType.take(4).uppercase()
}

fun formatShortDate(iso: String?): String = iso?.take(10) ?: "—"

@Composable
fun GovernanceCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(
        shape = RoundedCornerShape(12.dp),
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
fun GovernanceFilterRow(
    options: List<Pair<String, String>>,
    selectedKey: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp),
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
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
            )
        }
    }
}

@Composable
fun GovernanceSearchField(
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
        shape = RoundedCornerShape(10.dp),
        modifier = modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp),
    )
}

@Composable
fun GovernancePillBadge(
    text: String,
    containerColor: Color,
    contentColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        color = containerColor,
        contentColor = contentColor,
        shape = RoundedCornerShape(6.dp),
        modifier = modifier,
    ) {
        Text(
            text = text,
            style = NoteKoiMonoStyle.copy(fontSize = 12.sp, fontWeight = FontWeight.Bold),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RejectReasonBottomSheet(
    title: String,
    targetName: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
    minLength: Int = 5,
    confirmLabel: String = "Reject",
    promptDescription: String = "Provide a clear reason for rejecting \"$targetName\". This will be communicated directly to the user.",
) {
    var reason by remember { mutableStateOf("") }
    val trimmedLen = reason.trim().length

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = promptDescription,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            OutlinedTextField(
                value = reason,
                onValueChange = { reason = it },
                label = { Text("Reason (required)") },
                placeholder = { Text("e.g. Incomplete notes, blurry pages, or wrong course") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
                maxLines = 6,
                shape = RoundedCornerShape(10.dp),
                supportingText = {
                    Text(
                        text = if (trimmedLen < minLength) {
                            "Minimum $minLength characters required ($trimmedLen/$minLength)"
                        } else {
                            "$trimmedLen / 500 characters"
                        },
                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                    )
                },
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
                Button(
                    onClick = { onConfirm(reason.trim()) },
                    enabled = trimmedLen >= minLength,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError,
                    ),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text(confirmLabel)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EscalateReasonBottomSheet(
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
    minLength: Int = 10,
) {
    var reason by remember { mutableStateOf("") }
    val trimmedLen = reason.trim().length

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Escalate to Sub Admin",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                )
                Text(
                    text = "Forward this report to your College Sub Admin for higher-level resolution.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            OutlinedTextField(
                value = reason,
                onValueChange = { reason = it },
                label = { Text("Escalation note (required)") },
                placeholder = { Text("Explain why this report requires Sub Admin intervention...") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 3,
                maxLines = 5,
                shape = RoundedCornerShape(10.dp),
                supportingText = {
                    Text(
                        text = if (trimmedLen < minLength) {
                            "Minimum $minLength characters required ($trimmedLen/$minLength)"
                        } else {
                            "$trimmedLen / 500 characters"
                        },
                        style = NoteKoiMonoStyle.copy(fontSize = 12.sp),
                    )
                },
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Cancel")
                }
                Button(
                    onClick = { onConfirm(reason.trim()) },
                    enabled = trimmedLen >= minLength,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).defaultMinSize(minHeight = 48.dp),
                ) {
                    Text("Escalate")
                }
            }
        }
    }
}

@Composable
fun ConfirmActionDialog(
    title: String,
    message: String,
    confirmLabel: String,
    isDestructive: Boolean = false,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(16.dp),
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
                shape = RoundedCornerShape(10.dp),
                colors = if (isDestructive) {
                    ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError,
                    )
                } else {
                    ButtonDefaults.buttonColors()
                },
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
