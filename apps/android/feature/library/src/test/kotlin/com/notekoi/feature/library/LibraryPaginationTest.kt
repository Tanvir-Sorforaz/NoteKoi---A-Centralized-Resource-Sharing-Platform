package com.notekoi.feature.library

import com.notekoi.core.model.AudienceType
import com.notekoi.core.model.EntityRef
import com.notekoi.core.model.PageMeta
import com.notekoi.core.model.ResourceListItem
import com.notekoi.core.model.ResourceState
import com.notekoi.core.model.UploaderType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LibraryPaginationTest {

    private fun makeItem(id: String): ResourceListItem = ResourceListItem(
        id = id,
        title = "Resource $id",
        resourceType = "NOTES",
        audience = AudienceType.PLATFORM,
        isProtected = false,
        state = ResourceState.APPROVED,
        uploaderType = UploaderType.STUDENT,
        collegeId = "col-1",
        createdAt = "2026-11-20T00:00:00Z",
        updatedAt = "2026-11-20T00:00:00Z",
        uploader = EntityRef("u1", "Student"),
        college = EntityRef("col-1", "College"),
        department = EntityRef("dept-1", "CSE"),
        course = EntityRef("c-1", "CSE-301"),
    )

    @Test
    fun `page 1 replaces existing items and deduplicates incoming items`() {
        val existing = listOf(makeItem("old-1"), makeItem("old-2"))
        val incoming = listOf(makeItem("r1"), makeItem("r2"), makeItem("r1"))

        val result = mergePaginatedPage(
            existing = existing,
            incoming = incoming,
            requestedPage = 1,
            pageSize = 20,
            meta = PageMeta(page = 1, pageSize = 20, total = 30, totalPages = 2),
            idSelector = { it.id },
        )

        assertEquals(listOf("r1", "r2"), result.items.map { it.id })
        assertEquals(1, result.page)
        assertEquals(2, result.totalPages)
        assertTrue(result.hasMore)
    }

    @Test
    fun `page 2 appends new items and deduplicates overlaps`() {
        val existing = listOf(makeItem("r1"), makeItem("r2"))
        val incoming = listOf(makeItem("r2"), makeItem("r3"), makeItem("r4"), makeItem("r3"))

        val result = mergePaginatedPage(
            existing = existing,
            incoming = incoming,
            requestedPage = 2,
            pageSize = 20,
            meta = PageMeta(page = 2, pageSize = 20, total = 4, totalPages = 2),
            idSelector = { it.id },
        )

        assertEquals(listOf("r1", "r2", "r3", "r4"), result.items.map { it.id })
        assertEquals(2, result.page)
        assertEquals(2, result.totalPages)
        assertFalse(result.hasMore)
    }

    @Test
    fun `zero total pages results in hasMore false`() {
        val result = mergePaginatedPage(
            existing = emptyList(),
            incoming = emptyList<ResourceListItem>(),
            requestedPage = 1,
            pageSize = 20,
            meta = PageMeta(page = 1, pageSize = 20, total = 0, totalPages = 0),
            idSelector = { it.id },
        )

        assertTrue(result.items.isEmpty())
        assertFalse(result.hasMore)
    }

    @Test
    fun `missing meta falls back to pageSize check for hasMore`() {
        val fullPage = (1..20).map { makeItem("r$it") }
        val fullResult = mergePaginatedPage(
            existing = emptyList(),
            incoming = fullPage,
            requestedPage = 1,
            pageSize = 20,
            meta = null,
            idSelector = { it.id },
        )
        assertTrue(fullResult.hasMore)

        val partialPage = listOf(makeItem("r21"), makeItem("r22"))
        val partialResult = mergePaginatedPage(
            existing = fullPage,
            incoming = partialPage,
            requestedPage = 2,
            pageSize = 20,
            meta = null,
            idSelector = { it.id },
        )
        assertEquals(22, partialResult.items.size)
        assertFalse(partialResult.hasMore)
    }

    @Test
    fun `library scopes expose exact multi-scope labels and student default is My Session`() {
        assertEquals(
            listOf("My Session", "My College", "Platform"),
            LibraryScope.entries.map { it.label },
        )
        val defaultState = LibraryUiState()
        assertEquals(LibraryScope.MY_SESSION, defaultState.studentScope)
        assertEquals(TeacherLibrarySubTab.MY_COURSES, defaultState.teacherSubTab)
        assertEquals("newest", defaultState.sort)
    }
}
