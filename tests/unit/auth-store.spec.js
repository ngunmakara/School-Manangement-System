import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchCurrentUser, login, logout } from '../../src/api/authService'
import { useAuthStore } from '../../src/stores/auth'
import { AUTH_STORAGE_KEY, readStoredAuth, writeStoredAuth } from '../../src/utils/authStorage'

vi.mock('../../src/api/authService', () => ({
  fetchCurrentUser: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}))

const future = () => new Date(Date.now() + 60 * 60 * 1000).toISOString()
const past = () => new Date(Date.now() - 60 * 1000).toISOString()

const apiUser = {
  id: 7,
  name: 'Amara Mensah',
  email: 'amara@example.edu',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

function storeSession(overrides = {}) {
  const session = {
    token: 'stored-token',
    tokenType: 'Bearer',
    expiresAt: future(),
    user: { ...apiUser, name: 'Cached User' },
    ...overrides,
  }
  writeStoredAuth(session)
  return session
}

beforeEach(() => {
  window.localStorage.clear()
  setActivePinia(createPinia())
  vi.clearAllMocks()
  fetchCurrentUser.mockResolvedValue(apiUser)
  login.mockResolvedValue({
    token: 'new-token',
    tokenType: 'Bearer',
    expiresAt: future(),
    user: apiUser,
  })
  logout.mockResolvedValue({ message: 'Logged out successfully.' })
})

describe('auth store', () => {
  it('initializes as a guest when no session is stored', async () => {
    const store = useAuthStore()

    await expect(store.initialize()).resolves.toBe(false)
    expect(store.initialized).toBe(true)
    expect(store.isAuthenticated).toBe(false)
    expect(fetchCurrentUser).not.toHaveBeenCalled()
  })

  it('restores a stored session and refreshes the current user', async () => {
    storeSession()
    const store = useAuthStore()

    await expect(store.initialize()).resolves.toBe(true)
    expect(fetchCurrentUser).toHaveBeenCalledTimes(1)
    expect(store.user).toMatchObject({ id: '7', name: 'Amara Mensah' })
    expect(readStoredAuth().user.name).toBe('Amara Mensah')
    expect(store.getAccessToken()).toBe('stored-token')
  })

  it('keeps a cached user when restoration cannot reach the server', async () => {
    storeSession()
    fetchCurrentUser.mockRejectedValue({
      status: 0,
      message: 'Could not reach the CampusHub server.',
      errors: {},
    })
    const store = useAuthStore()

    await expect(store.initialize()).resolves.toBe(true)
    expect(store.user.name).toBe('Cached User')
    expect(store.getAccessToken()).toBe('stored-token')
  })

  it('clears expired or rejected stored sessions', async () => {
    storeSession({ expiresAt: past() })
    let store = useAuthStore()

    await expect(store.initialize()).resolves.toBe(false)
    expect(fetchCurrentUser).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()

    window.localStorage.clear()
    setActivePinia(createPinia())
    storeSession()
    fetchCurrentUser.mockRejectedValue({
      status: 401,
      message: 'Unauthenticated.',
      errors: {},
    })
    store = useAuthStore()

    await expect(store.initialize()).resolves.toBe(false)
    expect(store.isAuthenticated).toBe(false)
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('logs in, persists the session, and exposes account details', async () => {
    const store = useAuthStore()

    const result = await store.login({
      email: 'amara@example.edu',
      password: 'secret',
      deviceName: 'CampusHub Web',
    })

    expect(result.ok).toBe(true)
    expect(login).toHaveBeenCalledWith({
      email: 'amara@example.edu',
      password: 'secret',
      deviceName: 'CampusHub Web',
    })
    expect(store.isAuthenticated).toBe(true)
    expect(store.displayName).toBe('Amara Mensah')
    expect(store.userInitials).toBe('AM')
    expect(store.getAccessToken()).toBe('new-token')
    expect(readStoredAuth()).toMatchObject({
      token: 'new-token',
      user: { id: '7', email: 'amara@example.edu' },
    })
  })

  it('returns backend login errors without creating a session', async () => {
    login.mockRejectedValue({
      status: 422,
      message: 'These credentials do not match our records.',
      errors: { email: ['These credentials do not match our records.'] },
    })
    const store = useAuthStore()

    const result = await store.login({ email: 'wrong@example.edu', password: 'bad' })

    expect(result).toMatchObject({
      ok: false,
      error: {
        status: 422,
        errors: { email: ['These credentials do not match our records.'] },
      },
    })
    expect(store.isAuthenticated).toBe(false)
    expect(store.loginError).toBe('These credentials do not match our records.')
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('clears local state on logout even when the server call fails', async () => {
    storeSession()
    const store = useAuthStore()
    await store.initialize()
    logout.mockRejectedValue({
      status: 0,
      message: 'Could not reach the CampusHub server.',
      errors: {},
    })

    const result = await store.logout()

    expect(result.ok).toBe(false)
    expect(logout).toHaveBeenCalledTimes(1)
    expect(store.isAuthenticated).toBe(false)
    expect(store.user).toBeNull()
    expect(store.getAccessToken()).toBe('')
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })
})
