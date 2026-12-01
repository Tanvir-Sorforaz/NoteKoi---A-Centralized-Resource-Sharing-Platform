package com.notekoi.feature.upload

import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class FileValidatorTest {
    @Test
    fun `allows PDF, PNG, JPG for Protected uploads`() {
        assertTrue(FileValidator.isProtectedEligible("application/pdf"))
        assertTrue(FileValidator.isProtectedEligible("image/png"))
        assertTrue(FileValidator.isProtectedEligible("image/jpeg"))
    }

    @Test
    fun `blocks Office documents from Protected uploads`() {
        assertFalse(FileValidator.isProtectedEligible("application/msword"))
        assertFalse(
            FileValidator.isProtectedEligible(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ),
        )
        assertFalse(
            FileValidator.isProtectedEligible(
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            ),
        )
    }

    @Test
    fun `rejects files larger than 50 MB`() {
        val overLimit = FileValidator.MAX_UPLOAD_BYTES + 1L
        assertNotNull(FileValidator.validateFile("application/pdf", overLimit))
        assertNull(FileValidator.validateFile("application/pdf", FileValidator.MAX_UPLOAD_BYTES))
    }
}
