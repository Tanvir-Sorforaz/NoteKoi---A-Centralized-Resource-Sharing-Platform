package com.notekoi.core.network

import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.SessionState
import com.notekoi.core.auth.TokenStore
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class ProtectedClientInterceptorTest {
    @Test
    fun `attaches HMAC headers only for resource download paths`() {
        val server = MockWebServer()
        server.start()
        try {
            server.enqueue(MockResponse().setResponseCode(200).setBody("ok"))
            server.enqueue(MockResponse().setResponseCode(200).setBody("ok"))

            val client = OkHttpClient.Builder()
                .addInterceptor(ProtectedClientInterceptor())
                .build()

            client.newCall(
                Request.Builder().url(server.url("/api/v1/resources/res-123/download")).build(),
            ).execute().close()

            val downloadReq = server.takeRequest()
            assertEquals("android", downloadReq.getHeader("X-NoteKoi-Client"))
            val ts = downloadReq.getHeader("X-NoteKoi-Timestamp")
            val nonce = downloadReq.getHeader("X-NoteKoi-Nonce")
            val sig = downloadReq.getHeader("X-NoteKoi-Signature")
            assertNotNull(ts)
            assertNotNull(nonce)
            assertEquals(
                ProtectedClientInterceptor.sign(BuildConfig.ANDROID_CLIENT_SECRET, ts!!, nonce!!, "res-123"),
                sig,
            )

            client.newCall(
                Request.Builder().url(server.url("/api/v1/resources/res-123")).build(),
            ).execute().close()

            val detailReq = server.takeRequest()
            assertNull(detailReq.getHeader("X-NoteKoi-Client"))
        } finally {
            server.shutdown()
        }
    }
}
