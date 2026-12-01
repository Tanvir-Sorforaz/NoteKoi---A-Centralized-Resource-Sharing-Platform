package com.notekoi.core.network

import com.notekoi.core.model.ApiErrorEnvelope
import com.notekoi.core.model.ApiFieldError
import kotlinx.serialization.json.Json
import retrofit2.HttpException
import java.io.IOException

class AppNetworkException(
    val httpCode: Int,
    val code: String,
    override val message: String,
    val fieldErrors: List<ApiFieldError> = emptyList(),
    val retryAfterSeconds: Int? = null,
) : Exception(message)

object ApiErrorMapper {
    private val json = Json { ignoreUnknownKeys = true }

    fun fromThrowable(error: Throwable): AppNetworkException {
        if (error is AppNetworkException) return error

        if (error is HttpException) {
            val rawBody = error.response()?.errorBody()?.string()
            val retryAfterHeader = error.response()?.headers()?.get("Retry-After")?.toIntOrNull()
            val parsed = rawBody?.let {
                runCatching { json.decodeFromString<ApiErrorEnvelope>(it) }.getOrNull()
            }
            val retryAfterFromBody = parsed?.errors?.firstOrNull()?.retryAfterSeconds
            return AppNetworkException(
                httpCode = error.code(),
                code = parsed?.code ?: "HTTP_${error.code()}",
                message = parsed?.message ?: error.message(),
                fieldErrors = parsed?.errors ?: emptyList(),
                retryAfterSeconds = retryAfterHeader ?: retryAfterFromBody,
            )
        }

        if (error is IOException) {
            return AppNetworkException(
                httpCode = 0,
                code = "NETWORK_UNAVAILABLE",
                message = "No network connection. Check your connection or read Saved offline.",
            )
        }

        return AppNetworkException(
            httpCode = 0,
            code = "UNKNOWN_ERROR",
            message = error.message ?: "Unexpected error",
        )
    }
}
