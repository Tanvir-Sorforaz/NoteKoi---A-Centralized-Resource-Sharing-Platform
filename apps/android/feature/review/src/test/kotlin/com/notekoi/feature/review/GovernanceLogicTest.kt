package com.notekoi.feature.review

import com.notekoi.core.model.AudienceType
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceState
import com.notekoi.core.model.UploaderType
import com.notekoi.core.network.EscalationItem
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GovernanceLogicTest {

    private fun makeResource(
        id: String,
        uploaderType: UploaderType = UploaderType.STUDENT,
        state: ResourceState = ResourceState.APPROVED,
        audience: AudienceType = AudienceType.COLLEGE,
        collegeId: String = "col-1",
        deptId: String = "dept-1",
        sessionId: String? = "sess-1",
    ): ResourceListItem = ResourceListItem(
        id = id,
        title = "Resource $id",
        resourceType = "NOTE",
        audience = audience,
        state = state,
        uploaderType = uploaderType,
        collegeId = collegeId,
        sessionId = sessionId,
        createdAt = "2026-11-30T10:00:00Z",
        updatedAt = "2026-11-30T10:00:00Z",
        uploader = EntityRef("u-$id", "User $id"),
        department = EntityRef(deptId, "CSE"),
        course = EntityRef("c-1", "CSE-301"),
        session = sessionId?.let { EntityRef(it, "2023-24") },
    )

    @Test
    fun `bulk promote eligibility accepts only approved college student uploads in CR batch`() {
        val items = listOf(
            makeResource("eligible-1"),
            makeResource("teacher-upload", uploaderType = UploaderType.TEACHER),
            makeResource("already-platform", audience = AudienceType.PLATFORM),
            makeResource("private-note", audience = AudienceType.PRIVATE),
            makeResource("permitted-note", audience = AudienceType.PERMITTED),
            makeResource("pending-note", state = ResourceState.PENDING),
            makeResource("in-review-note", state = ResourceState.IN_REVIEW),
            makeResource("rejected-note", state = ResourceState.REJECTED),
            makeResource("other-college", collegeId = "col-2"),
            makeResource("other-dept", deptId = "dept-2"),
            makeResource("other-session", sessionId = "sess-2"),
        )

        val eligible = filterEligibleBulkPromoteResources(
            items = items,
            crCollegeId = "col-1",
            crDepartmentId = "dept-1",
            crSessionId = "sess-1",
        )

        assertEquals(listOf("eligible-1"), eligible.map { it.id })
    }

    @Test
    fun `bulk promote eligibility returns empty when CR batch scope is incomplete`() {
        val items = listOf(makeResource("eligible-1"))

        assertTrue(
            filterEligibleBulkPromoteResources(items, null, "dept-1", "sess-1").isEmpty(),
        )
        assertTrue(
            filterEligibleBulkPromoteResources(items, "col-1", "", "sess-1").isEmpty(),
        )
        assertTrue(
            filterEligibleBulkPromoteResources(items, "col-1", "dept-1", null).isEmpty(),
        )
    }

    @Test
    fun `escalation decision spec maps report escalation to RESOLVED and DISMISSED`() {
        val reportEscalation = EscalationItem(
            id = "esc-report",
            resourceId = "res-1",
            reportId = "rep-1",
            deletionRequestId = null,
            reason = "Repeated copyright violation",
            status = "OPEN",
            createdAt = "2026-11-30T10:00:00Z",
        )

        val spec = escalationDecisionSpecFor(reportEscalation)

        assertEquals(EscalationKind.REPORT, spec.kind)
        assertEquals("Resolve", spec.primaryLabel)
        assertEquals("RESOLVED", spec.primaryDecision)
        assertEquals("Dismiss", spec.secondaryLabel)
        assertEquals("DISMISSED", spec.secondaryDecision)
    }

    @Test
    fun `escalation decision spec maps deletion escalation to APPROVED and DENIED`() {
        val deletionEscalation = EscalationItem(
            id = "esc-deletion",
            resourceId = "res-2",
            reportId = null,
            deletionRequestId = "del-1",
            reason = "Author requests removal",
            status = "OPEN",
            createdAt = "2026-11-30T10:00:00Z",
        )

        val spec = escalationDecisionSpecFor(deletionEscalation)

        assertEquals(EscalationKind.DELETION_REQUEST, spec.kind)
        assertEquals("Approve Delete", spec.primaryLabel)
        assertEquals("APPROVED", spec.primaryDecision)
        assertEquals("Deny", spec.secondaryLabel)
        assertEquals("DENIED", spec.secondaryDecision)
    }
}
