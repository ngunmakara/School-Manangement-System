export const AUTH_STORAGE_KEY = 'campushub:auth:v1'

function getStorage() {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage || null
  } catch {
    return null
  }
}

function normalizeUser(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  if (value.id === undefined || value.id === null || String(value.id).trim() === '') return null

  return {
    id: String(value.id),
    name: String(value.name ?? '').trim(),
    email: String(value.email ?? '').trim(),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
  }
}

function normalizeExpiresAt(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

export function normalizeAuthSession(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null

  const token = typeof input.token === 'string' ? input.token.trim() : ''
  if (!token) return null

  const tokenType =
    typeof input.tokenType === 'string' && input.tokenType.trim()
      ? input.tokenType.trim()
      : 'Bearer'

  return {
    token,
    tokenType,
    expiresAt: normalizeExpiresAt(input.expiresAt),
    user: normalizeUser(input.user),
  }
}

export function readStoredAuth() {
  const storage = getStorage()
  if (!storage) return null

  let raw
  try {
    raw = storage.getItem(AUTH_STORAGE_KEY)
  } catch {
    return null
  }

  if (raw === null) return null

  try {
    const session = normalizeAuthSession(JSON.parse(raw))
    if (!session) clearStoredAuth()
    return session
  } catch {
    clearStoredAuth()
    return null
  }
}

export function writeStoredAuth(input) {
  const session = normalizeAuthSession(input)
  if (!session) return false

  const storage = getStorage()
  if (!storage) return false

  try {
    storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
    return true
  } catch {
    return false
  }
}

export function clearStoredAuth() {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    return
  }
}

export function isAuthExpired(auth, now = Date.now()) {
  if (!auth?.expiresAt) return false
  const expires = Date.parse(auth.expiresAt)
  return Number.isFinite(expires) && expires <= now
}

export function getStoredAccessToken() {
  const auth = readStoredAuth()
  return auth && !isAuthExpired(auth) ? auth.token : ''
}
