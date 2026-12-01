package com.notekoi.feature.admin

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AdminLogicTest {

    // =========================================================================
    // validateAdminOverride
    // =========================================================================
    @Test
    fun `validateAdminOverride rejects justification under 10 chars`() {
        val error = validateAdminOverride(
            justification = "too short",
            originalTitle = "OS Notes",
            newTitle = "OS Notes Updated",
            originalDescription = null,
            newDescription = null,
            originalTags = listOf("os"),
            newTags = listOf("os"),
            originalResourceType = "NOTES",
            newResourceType = "NOTES",
            originalAudience = "COLLEGE",
            newAudience = "COLLEGE",
            originalState = "PENDING",
            newState = "PENDING",
        )
        assertNotNull(error)
        assertTrue(error!!.contains("10"))
    }

    @Test
    fun `validateAdminOverride rejects when no fields changed`() {
        val error = validateAdminOverride(
            justification = "Valid justification over ten characters",
            originalTitle = "OS Notes",
            newTitle = "OS Notes",
            originalDescription = "First draft",
            newDescription = "First draft",
            originalTags = listOf("os", "mid"),
            newTags = listOf("os", "mid"),
            originalResourceType = "NOTES",
            newResourceType = "NOTES",
            originalAudience = "COLLEGE",
            newAudience = "COLLEGE",
            originalState = "APPROVED",
            newState = "APPROVED",
        )
        assertNotNull(error)
        assertTrue(error!!.contains("at least one", ignoreCase = true))
    }

    @Test
    fun `validateAdminOverride rejects title shorter than 3 chars`() {
        val error = validateAdminOverride(
            justification = "Valid justification over ten characters",
            originalTitle = "OS Notes",
            newTitle = "OS",
            originalDescription = null,
            newDescription = null,
            originalTags = emptyList(),
            newTags = emptyList(),
            originalResourceType = "NOTES",
            newResourceType = "NOTES",
            originalAudience = "COLLEGE",
            newAudience = "COLLEGE",
            originalState = "APPROVED",
            newState = "APPROVED",
        )
        assertNotNull(error)
        assertTrue(error!!.contains("Title", ignoreCase = true))
    }

    @Test
    fun `validateAdminOverride accepts valid override when audience or state changes`() {
        val error = validateAdminOverride(
            justification = "Promoted to Platform after curriculum committee review.",
            originalTitle = "OS Notes",
            newTitle = "OS Notes",
            originalDescription = null,
            newDescription = null,
            originalTags = listOf("os"),
            newTags = listOf("os"),
            originalResourceType = "NOTES",
            newResourceType = "NOTES",
            originalAudience = "COLLEGE",
            newAudience = "PLATFORM",
            originalState = "PENDING",
            newState = "APPROVED",
        )
        assertNull(error)
    }

    // =========================================================================
    // validateEmergencySubAdmin
    // =========================================================================
    @Test
    fun `validateEmergencySubAdmin allows optional reason in standard mode`() {
        assertNull(validateEmergencySubAdmin(emergency = false, reason = "", expiresAt = null))
        assertNull(validateEmergencySubAdmin(emergency = false, reason = "", expiresAt = "2027-06-30"))
    }

    @Test
    fun `validateEmergencySubAdmin enforces reason min 5 chars in emergency mode`() {
        val error = validateEmergencySubAdmin(emergency = true, reason = "abcd", expiresAt = null)
        assertNotNull(error)
        assertTrue(error!!.contains("5"))

        assertNull(
            validateEmergencySubAdmin(
                emergency = true,
                reason = "Previous Sub Admin stepped down unexpectedly",
                expiresAt = "2027-06-30",
            ),
        )
    }

    @Test
    fun `validateEmergencySubAdmin rejects malformed expiry date`() {
        val error = validateEmergencySubAdmin(
            emergency = false,
            reason = "Valid note",
            expiresAt = "30-06-2027",
        )
        assertNotNull(error)
        assertTrue(error!!.contains("YYYY-MM-DD"))
    }

    // =========================================================================
    // validateSessionDates
    // =========================================================================
    @Test
    fun `validateSessionDates accepts blank or ordered ISO dates`() {
        assertNull(validateSessionDates(null, null))
        assertNull(validateSessionDates("", ""))
        assertNull(validateSessionDates("2025-01-10", null))
        assertNull(validateSessionDates("2025-01-10", "2025-01-10"))
        assertNull(validateSessionDates("2025-01-10", "2026-06-30"))
    }

    @Test
    fun `validateSessionDates rejects inverted or invalid dates`() {
        val inverted = validateSessionDates("2026-05-01", "2025-05-01")
        assertNotNull(inverted)
        assertTrue(inverted!!.contains("on or after", ignoreCase = true))

        val badFormat = validateSessionDates("2025/01/01", "2026-01-01")
        assertNotNull(badFormat)

        val impossible = validateSessionDates("2025-02-30", null)
        assertNotNull(impossible)
    }

    @Test
    fun `formatUptime formats seconds minutes hours days cleanly`() {
        assertEquals("0s", formatUptime(0))
        assertEquals("45s", formatUptime(45))
        assertEquals("3m", formatUptime(180))
        assertEquals("2h 5m", formatUptime(7500))
        assertEquals("1d 2h 5m", formatUptime(86400 + 7500))
    }
}
