package com.notekoi.core.network

import com.notekoi.core.auth.TokenStore
import okhttp3.Interceptor
import okhttp3.Response
import java.util.UUID
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthInterceptor @Inject constructor(
    private val tokenStore: TokenStore,
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        if (original.header("No-Auth") != null) {
            return chain.proceed(original.newBuilder().removeHeader("No-Auth").build())
        }
        if (original.header("Authorization") != null) {
            return chain.proceed(original)
        }
        val token = tokenStore.getAccessToken()
        val request = if (!token.isNullOrBlank()) {
            original.newBuilder().header("Authorization", "Bearer $token").build()
        } else {
            original
        }
        return chain.proceed(request)
    }
}

@Singleton
class ProtectedClientInterceptor @Inject constructor() : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val segments = request.url.pathSegments
        val downloadIndex = segments.indexOf("download")
        if (downloadIndex >= 1 && segments.getOrNull(downloadIndex - 2) == "resources") {
            val resourceId = segments[downloadIndex - 1]
            val timestamp = (System.currentTimeMillis() / 1000L).toString()
            val nonce = UUID.randomUUID().toString()
            val signature = sign(BuildConfig.ANDROID_CLIENT_SECRET, timestamp, nonce, resourceId)
            val signedRequest = request.newBuilder()
                .header("X-NoteKoi-Client", "android")
                .header("X-NoteKoi-Timestamp", timestamp)
                .header("X-NoteKoi-Nonce", nonce)
                .header("X-NoteKoi-Signature", signature)
                .build()
            return chain.proceed(signedRequest)
        }
        return chain.proceed(request)
    }

    companion object {
        fun sign(secret: String, timestamp: String, nonce: String, resourceId: String): String {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
            val bytes = mac.doFinal("$timestamp:$nonce:$resourceId".toByteArray(Charsets.UTF_8))
            return bytes.joinToString("") { "%02x".format(it) }
        }
    }
}
