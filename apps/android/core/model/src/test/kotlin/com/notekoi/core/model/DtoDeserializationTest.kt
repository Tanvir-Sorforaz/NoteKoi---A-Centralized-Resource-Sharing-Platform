package com.notekoi.core.model

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DtoDeserializationTest {
    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
    }

    @Test
    fun `parses backend NotificationView payload shape`() {
        val raw = """
            {
              "success": true,
              "message": "Notifications loaded",
              "data": [
                {
                  "id": "n-1",
                  "type": "RESOURCE_REJECTED",
                  "payload": {
                    "resourceId": "r-1",
                    "resourceTitle": "Calculus Notes",
                    "reason": "Blurry scan"
                  },
                  "readAt": null,
                  "createdAt": "2026-11-29T10:00:00.000Z"
                }
              ]
            }
        """.trimIndent()

        val parsed = json.decodeFromString<ApiEnvelope<List<NotificationItem>>>(raw)
        val item = parsed.data.single()
        assertEquals("Resource rejected", item.displayTitle())
        assertEquals("Calculus Notes was rejected: Blurry scan", item.displayBody())
        assertNull(item.readAt)
    }

    @Test
    fun `parses backend RegisterResponse shape`() {
        val raw = """
            {
              "success": true,
              "message": "Account created.",
              "data": {
                "userId": "u-1",
                "email": "student@notekoi.edu",
                "type": "STUDENT",
                "verificationEmailSent": true
              }
            }
        """.trimIndent()

        val parsed = json.decodeFromString<ApiEnvelope<RegisterResponse>>(raw)
        assertEquals("u-1", parsed.data.userId)
        assertEquals(UserType.STUDENT, parsed.data.type)
    }

    @Test
    fun `parses non-message action payloads into SimpleMessageResponse`() {
        val raw = """
            {
              "success": true,
              "message": "Folder deleted",
              "data": { "id": "f-1", "deleted": true }
            }
        """.trimIndent()

        val parsed = json.decodeFromString<ApiEnvelope<SimpleMessageResponse>>(raw)
        assertEquals("Folder deleted", parsed.message)
        assertNull(parsed.data.message)
    }

    @Test
    fun `parses semester detail with Sir's slides null category id`() {
        val raw = """
            {
              "success": true,
              "message": "Semester loaded",
              "data": {
                "id": "sem-1",
                "number": 1,
                "name": "Semester 1",
                "courses": [
                  {
                    "id": "sc-1",
                    "courseId": "c-1",
                    "name": "Discrete Mathematics",
                    "department": "CSE",
                    "teacherNames": ["Dr. Rahman"],
                    "fileCount": 4,
                    "categories": [
                      { "id": null, "name": "Sir's slides", "isSystem": true, "fileCount": 0 },
                      { "id": "cat-1", "name": "Midterm", "isSystem": false, "fileCount": 2 }
                    ]
                  }
                ]
              }
            }
        """.trimIndent()

        val parsed = json.decodeFromString<ApiEnvelope<SemesterDetailResponse>>(raw)
        val course = parsed.data.courses.single()
        assertEquals("Discrete Mathematics", course.displayName())
        assertEquals(2, course.categories.size)
        assertNull(course.categories[0].id)
        assertEquals("Sir's slides", course.categories[0].name)
        assertEquals("cat-1", course.categories[1].id)
    }
}
