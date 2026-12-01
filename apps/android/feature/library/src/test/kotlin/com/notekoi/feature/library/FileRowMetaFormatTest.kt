package com.notekoi.feature.library

import com.notekoi.core.ui.components.formatFileRowMetaPrefix
import org.junit.Assert.assertEquals
import org.junit.Test

class FileRowMetaFormatTest {

    @Test
    fun `formatFileRowMetaPrefix includes session name when non-blank`() {
        val result = formatFileRowMetaPrefix(
            courseName = "Data Structures",
            sessionName = "2022-23",
            versionLabel = "v1",
            sizeLabel = "1.8 MB",
        )
        assertEquals("Data Structures · 2022-23 · v1 · 1.8 MB", result)
    }

    @Test
    fun `formatFileRowMetaPrefix omits null or blank session name cleanly`() {
        val result = formatFileRowMetaPrefix(
            courseName = "Algorithms",
            sessionName = "   ",
            versionLabel = "v2",
            sizeLabel = "950 KB",
        )
        assertEquals("Algorithms · v2 · 950 KB", result)
    }
}
