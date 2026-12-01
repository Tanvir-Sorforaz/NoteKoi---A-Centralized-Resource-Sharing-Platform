package com.notekoi.core.network

import com.notekoi.core.auth.SessionManager
import com.notekoi.core.auth.TokenStore
import com.notekoi.core.model.ApiEnvelope
import com.notekoi.core.model.ApiErrorEnvelope
import com.notekoi.core.model.RefreshResponse
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.Authenticator
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.Route
import javax.inject.Inject
import javax.inject.Named
import javax.inject.Singleton

@Serializable
private data class RefreshRequestBody(val refreshToken: String)

@Singleton
class TokenRefreshAuthenticator @Inject constructor(
    private val tokenStore: TokenStore,
    private val sessionManager: SessionManager,
    @Named("baseUrl") private val baseUrl: String,
    @Named("refreshClient") private val refreshClient: OkHttpClient,
) : Authenticator {
    private val json = Json { ignoreUnknownKeys = true }
    private val lock = Any()

    override fun authenticate(route: Route?, response: Response): Request? {
        if (response.request.url.encodedPath.endsWith("/api/v1/auth/refresh")) {
            return null
        }
        if (responseCount(response) >= 2) {
            return null
        }

        val failedToken = response.request.header("Authorization")?.removePrefix("Bearer ")?.trim()
        val errorBody = response.peekBody(4096).string()
        val errorCode = runCatching { json.decodeFromString<ApiErrorEnvelope>(errorBody).code }.getOrNull()

        if (errorCode == "TOKEN_REVOKED") {
            runBlocking { sessionManager.onSessionRevoked("Your session was revoked. Please sign in again.") }
            return null
        }

        synchronized(lock) {
            val currentToken = tokenStore.getAccessToken()
            if (!currentToken.isNullOrBlank() && currentToken != failedToken) {
                return response.request.newBuilder()
                    .header("Authorization", "Bearer $currentToken")
                    .build()
            }

            val refreshToken = tokenStore.getRefreshToken() ?: return null
            val bodyJson = json.encodeToString(RefreshRequestBody(refreshToken))
            val refreshReq = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/v1/auth/refresh")
                .post(bodyJson.toRequestBody("application/json".toMediaType()))
                .build()

            val refreshResp = runCatching { refreshClient.newCall(refreshReq).execute() }.getOrNull() ?: return null
            refreshResp.use { resp ->
                if (!resp.isSuccessful) {
                    val code = runCatching {
                        json.decodeFromString<ApiErrorEnvelope>(resp.body?.string().orEmpty()).code
                    }.getOrNull()
                    if (resp.code == 401 || code == "TOKEN_REVOKED") {
                        runBlocking { sessionManager.onSessionRevoked("Your session has expired or been revoked.") }
                    }
                    return null
                }

                val envelope = runCatching {
                    json.decodeFromString<ApiEnvelope<RefreshResponse>>(resp.body?.string().orEmpty())
                }.getOrNull() ?: return null

                tokenStore.saveTokens(
                    accessToken = envelope.data.token,
                    refreshToken = envelope.data.refreshToken,
                    expiresAt = envelope.data.expiresAt,
                )

                return response.request.newBuilder()
                    .header("Authorization", "Bearer ${envelope.data.token}")
                    .build()
            }
        }
    }

    private fun responseCount(response: Response): Int {
        var count = 1
        var prior = response.priorResponse
        while (prior != null) {
            count++
            prior = prior.priorResponse
        }
        return count
    }
}
