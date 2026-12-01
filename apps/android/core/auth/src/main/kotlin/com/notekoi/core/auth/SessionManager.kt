package com.notekoi.core.auth

import com.notekoi.core.model.MeResponse
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import javax.inject.Inject
import javax.inject.Singleton

sealed interface SessionState {
    data object Guest : SessionState
    data class Authenticated(
        val user: MeResponse,
        val isOffline: Boolean = false,
    ) : SessionState
    data class Revoked(val message: String) : SessionState
}

fun interface ProtectedVaultWiper {
    suspend fun wipeProtectedFiles()
}

@Singleton
class SessionManager @Inject constructor(
    private val tokenStore: TokenStore,
) {
    private val _state = MutableStateFlow<SessionState>(initialState())
    val state: StateFlow<SessionState> = _state.asStateFlow()

    private var vaultWiper: ProtectedVaultWiper? = null

    fun registerVaultWiper(wiper: ProtectedVaultWiper) {
        vaultWiper = wiper
    }

    private fun initialState(): SessionState {
        val snapshot = tokenStore.getUserSnapshot()
        val hasSession = !tokenStore.getAccessToken().isNullOrBlank() || !tokenStore.getRefreshToken().isNullOrBlank()
        return if (hasSession && snapshot != null) {
            SessionState.Authenticated(user = snapshot, isOffline = false)
        } else {
            SessionState.Guest
        }
    }

    fun onLoginSuccess(user: MeResponse, accessToken: String, refreshToken: String, expiresAt: String) {
        tokenStore.saveTokens(accessToken, refreshToken, expiresAt)
        tokenStore.saveUserSnapshot(user)
        _state.value = SessionState.Authenticated(user = user, isOffline = false)
    }

    fun updateUser(user: MeResponse) {
        tokenStore.saveUserSnapshot(user)
        val current = _state.value
        val offline = (current as? SessionState.Authenticated)?.isOffline ?: false
        _state.value = SessionState.Authenticated(user = user, isOffline = offline)
    }

    fun setOffline(offline: Boolean) {
        val current = _state.value
        if (current is SessionState.Authenticated) {
            _state.value = current.copy(isOffline = offline)
        }
    }

    suspend fun onExplicitSignOut() {
        tokenStore.clearAll()
        vaultWiper?.wipeProtectedFiles()
        _state.value = SessionState.Guest
    }

    suspend fun onSessionRevoked(reason: String = "Your session was revoked. Please sign in again.") {
        tokenStore.clearAll()
        vaultWiper?.wipeProtectedFiles()
        _state.value = SessionState.Revoked(reason)
    }

    fun acknowledgeRevocation() {
        if (_state.value is SessionState.Revoked) {
            _state.value = SessionState.Guest
        }
    }
}
