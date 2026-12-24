import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  fetchCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  updatePassword as updatePasswordRequest,
  updateProfile as updateProfileRequest,
} from '../api/authService'
import {
  clearStoredAuth,
  isAuthExpired,
  readStoredAuth,
  writeStoredAuth,
} from '../utils/authStorage'

const GENERIC_LOGIN_ERROR = 'Sign in could not be completed. Please try again.'

function normalizeUser(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null

  return {
    id: value.id === undefined || value.id === null ? '' : String(value.id),
    name: String(value.name ?? '').trim(),
    email: String(value.email ?? '').trim(),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
  }
}

function normalizeError(error) {
  return {
    status: error?.status ?? 0,
    message: error?.message || GENERIC_LOGIN_ERROR,
    errors: error?.errors && typeof error.errors === 'object' ? error.errors : {},
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const token = ref('')
  const tokenType = ref('Bearer')
  const expiresAt = ref(null)
  const initialized = ref(false)
  const restoring = ref(false)
  const loginState = ref('idle')
  const loginError = ref('')
  const logoutState = ref('idle')
  const profileState = ref('idle')
  const passwordState = ref('idle')

  const isAuthenticated = computed(
    () => Boolean(token.value) && !isAuthExpired({ expiresAt: expiresAt.value }),
  )
  const displayName = computed(() => user.value?.name || 'CampusHub user')
  const userEmail = computed(() => user.value?.email || '')
  const userInitials = computed(() => {
    const parts = displayName.value.trim().split(/\s+/).filter(Boolean)
    if (!parts.length) return 'CH'
    return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toUpperCase()
  })

  function persistSession() {
    writeStoredAuth({
      token: token.value,
      tokenType: tokenType.value,
      expiresAt: expiresAt.value,
      user: user.value,
    })
  }

  function applySession(session) {
    token.value = session.token
    tokenType.value = session.tokenType || 'Bearer'
    expiresAt.value = session.expiresAt || null
    user.value = normalizeUser(session.user)
    initialized.value = true
    persistSession()
  }

  function clearSession() {
    token.value = ''
    tokenType.value = 'Bearer'
    expiresAt.value = null
    user.value = null
    clearStoredAuth()
  }

  function handleUnauthorized() {
    clearSession()
    initialized.value = true
  }

  function getAccessToken() {
    return token.value && !isAuthExpired({ expiresAt: expiresAt.value }) ? token.value : ''
  }

  async function initialize() {
    if (initialized.value) return isAuthenticated.value

    restoring.value = true

    try {
      const stored = readStoredAuth()
      if (!stored) return false

      if (isAuthExpired(stored)) {
        clearSession()
        return false
      }

      token.value = stored.token
      tokenType.value = stored.tokenType || 'Bearer'
      expiresAt.value = stored.expiresAt || null
      user.value = stored.user

      try {
        const currentUser = await fetchCurrentUser()
        user.value = normalizeUser(currentUser)
        persistSession()
      } catch (error) {
        if (error?.status === 401) {
          clearSession()
          return false
        }
      }

      return isAuthenticated.value
    } finally {
      restoring.value = false
      initialized.value = true
    }
  }

  async function login(credentials) {
    loginState.value = 'loading'
    loginError.value = ''

    try {
      const payload = await loginRequest(credentials)
      if (!payload?.token) {
        throw new Error('The server did not return a session token.')
      }

      applySession({
        token: payload.token,
        tokenType: payload.tokenType,
        expiresAt: payload.expiresAt,
        user: payload.user,
      })

      return { ok: true, user: user.value }
    } catch (error) {
      const normalized = normalizeError(error)
      loginError.value = normalized.message
      return { ok: false, error: normalized }
    } finally {
      loginState.value = 'idle'
    }
  }

  async function updateProfile(input) {
    profileState.value = 'loading'

    try {
      const updated = await updateProfileRequest(input)
      user.value = normalizeUser(updated)
      persistSession()
      return { ok: true, user: user.value }
    } catch (error) {
      return { ok: false, error: normalizeError(error) }
    } finally {
      profileState.value = 'idle'
    }
  }

  async function updatePassword(input) {
    passwordState.value = 'loading'

    try {
      await updatePasswordRequest(input)
      clearSession()
      initialized.value = true
      return { ok: true }
    } catch (error) {
      return { ok: false, error: normalizeError(error) }
    } finally {
      passwordState.value = 'idle'
    }
  }

  async function logout() {
    logoutState.value = 'loading'

    let result = { ok: true }

    try {
      if (token.value) await logoutRequest()
    } catch (error) {
      result = { ok: false, error: normalizeError(error) }
    } finally {
      clearSession()
      initialized.value = true
      logoutState.value = 'idle'
    }

    return result
  }

  return {
    user,
    token,
    tokenType,
    expiresAt,
    initialized,
    restoring,
    loginState,
    loginError,
    logoutState,
    profileState,
    passwordState,
    isAuthenticated,
    displayName,
    userEmail,
    userInitials,
    initialize,
    login,
    logout,
    updateProfile,
    updatePassword,
    clearSession,
    handleUnauthorized,
    getAccessToken,
  }
})
