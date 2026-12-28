package com.notekoi.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.notekoi.core.auth.SessionManager
import com.notekoi.core.model.EntityRef
import com.notekoi.core.network.*
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class AuthStep {
    LOGIN,
    REGISTER,
    VERIFY_OTP,
    FORGOT_PASSWORD,
    RESET_PASSWORD,
}

data class AuthUiState(
    val step: AuthStep = AuthStep.LOGIN,
    val isLoading: Boolean = false,
    val errorMessage: String? = null,
    val infoMessage: String? = null,
    val retryAfterSeconds: Int = 0,
    val pendingEmail: String = "",
    val colleges: List<EntityRef> = emptyList(),
    val departments: List<EntityRef> = emptyList(),
    val sessions: List<EntityRef> = emptyList(),
)

@HiltViewModel
class AuthViewModel @Inject constructor(
    private val api: NoteKoiApi,
    private val sessionManager: SessionManager,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AuthUiState())
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    private var countdownJob: Job? = null

    fun setStep(step: AuthStep) {
        _uiState.update { it.copy(step = step, errorMessage = null, infoMessage = null) }
        if (step == AuthStep.REGISTER && _uiState.value.colleges.isEmpty()) {
            loadColleges()
        }
    }

    fun loadColleges() {
        viewModelScope.launch {
            runCatching { api.listColleges().data }
                .onSuccess { list -> _uiState.update { it.copy(colleges = list) } }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun loadDepartments(collegeId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(departments = emptyList(), sessions = emptyList(), errorMessage = null) }
            runCatching { api.listCollegeDepartments(collegeId).data.departments }
                .onSuccess { list -> _uiState.update { it.copy(departments = list) } }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun loadSessions(departmentId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(sessions = emptyList(), errorMessage = null) }
            runCatching { api.listDepartmentSessions(departmentId).data.sessions }
                .onSuccess { list -> _uiState.update { it.copy(sessions = list) } }
                .onFailure { err ->
                    val mapped = ApiErrorMapper.fromThrowable(err)
                    _uiState.update { it.copy(errorMessage = mapped.message) }
                }
        }
    }

    fun login(email: String, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            runCatching { api.login(LoginRequest(email.trim(), password)).data }
                .onSuccess { data ->
                    sessionManager.onLoginSuccess(
                        user = data.user,
                        accessToken = data.token,
                        refreshToken = data.refreshToken,
                        expiresAt = data.expiresAt,
                    )
                    _uiState.update { it.copy(isLoading = false) }
                    onSuccess()
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun registerStudent(
        name: String,
        email: String,
        password: String,
        collegeId: String,
        departmentId: String,
        sessionId: String,
        regNo: String,
    ) {
        if (!isValidPassword(password)) {
            _uiState.update {
                it.copy(errorMessage = "Password must be 8–72 characters with at least 1 letter and 1 number.")
            }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching {
                api.registerStudent(
                    RegisterStudentRequest(
                        role = "STUDENT",
                        name = name.trim(),
                        email = email.trim(),
                        password = password,
                        collegeId = collegeId,
                        departmentId = departmentId,
                        sessionId = sessionId,
                        regNo = regNo.trim(),
                    ),
                )
            }
                .onSuccess { resp ->
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            pendingEmail = email.trim(),
                            step = AuthStep.VERIFY_OTP,
                            infoMessage = resp.message,
                        )
                    }
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun registerTeacher(
        name: String,
        email: String,
        password: String,
        collegeId: String,
        departmentIds: List<String>,
    ) {
        if (!isValidPassword(password)) {
            _uiState.update {
                it.copy(errorMessage = "Password must be 8–72 characters with at least 1 letter and 1 number.")
            }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching {
                api.registerTeacher(
                    RegisterTeacherRequest(
                        role = "TEACHER",
                        name = name.trim(),
                        email = email.trim(),
                        password = password,
                        collegeId = collegeId,
                        departmentIds = departmentIds,
                    ),
                )
            }
                .onSuccess { resp ->
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            pendingEmail = email.trim(),
                            step = AuthStep.VERIFY_OTP,
                            infoMessage = resp.message,
                        )
                    }
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun verifyEmail(email: String, code: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.verifyEmail(VerifyEmailRequest(email.trim(), code.trim())) }
                .onSuccess { resp ->
                    _uiState.update {
                        it.copy(isLoading = false, step = AuthStep.LOGIN, infoMessage = resp.message)
                    }
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun resendOtp(email: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.resendVerification(EmailRequest(email.trim())) }
                .onSuccess { resp ->
                    _uiState.update { it.copy(isLoading = false, infoMessage = resp.message) }
                    resp.data.retryAfterSeconds?.let { startCountdown(it) }
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun forgotPassword(email: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.forgotPassword(EmailRequest(email.trim())) }
                .onSuccess { resp ->
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            pendingEmail = email.trim(),
                            step = AuthStep.RESET_PASSWORD,
                            infoMessage = resp.message,
                        )
                    }
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun resetPassword(email: String, code: String, newPassword: String) {
        if (!isValidPassword(newPassword)) {
            _uiState.update {
                it.copy(errorMessage = "Password must be 8–72 characters with at least 1 letter and 1 number.")
            }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching { api.resetPassword(ResetPasswordRequest(email.trim(), code.trim(), newPassword)) }
                .onSuccess { resp ->
                    _uiState.update {
                        it.copy(isLoading = false, step = AuthStep.LOGIN, infoMessage = resp.message)
                    }
                }
                .onFailure { err -> handleError(err, email.trim()) }
        }
    }

    fun resubmitProfile(
        regNo: String?,
        collegeId: String?,
        departmentId: String?,
        sessionId: String?,
        departmentIds: List<String>?,
        onDone: () -> Unit,
    ) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            runCatching {
                api.resubmitProfile(
                    ResubmitProfileRequest(
                        collegeId = collegeId,
                        departmentId = departmentId,
                        sessionId = sessionId,
                        regNo = regNo?.trim()?.takeIf { it.isNotEmpty() },
                        departmentIds = departmentIds,
                    ),
                ).data
            }
                .onSuccess { updatedMe ->
                    sessionManager.updateUser(updatedMe)
                    _uiState.update { it.copy(isLoading = false) }
                    onDone()
                }
                .onFailure { err -> handleError(err) }
        }
    }

    private fun handleError(err: Throwable, email: String = "") {
        val mapped = ApiErrorMapper.fromThrowable(err)
        if (mapped.code == "EMAIL_NOT_VERIFIED" && email.isNotEmpty()) {
            _uiState.update {
                it.copy(
                    isLoading = false,
                    pendingEmail = email,
                    step = AuthStep.VERIFY_OTP,
                    errorMessage = mapped.message,
                )
            }
            return
        }
        val displayMessage = if (mapped.code == "VALIDATION_ERROR" && mapped.fieldErrors.isNotEmpty()) {
            mapped.fieldErrors.joinToString("\n") { fe ->
                val field = fe.path.orEmpty().ifBlank { "field" }
                "$field: ${fe.message}"
            }
        } else {
            mapped.message
        }
        _uiState.update { it.copy(isLoading = false, errorMessage = displayMessage) }
        mapped.retryAfterSeconds?.let { startCountdown(it) }
    }

    private fun startCountdown(seconds: Int) {
        countdownJob?.cancel()
        countdownJob = viewModelScope.launch {
            var remaining = seconds
            while (remaining > 0) {
                _uiState.update { it.copy(retryAfterSeconds = remaining) }
                delay(1000)
                remaining--
            }
            _uiState.update { it.copy(retryAfterSeconds = 0) }
        }
    }

    companion object {
        fun isValidPassword(password: String): Boolean {
            return password.length in 8..72 &&
                password.any { it.isLetter() } &&
                password.any { it.isDigit() }
        }
    }
}
