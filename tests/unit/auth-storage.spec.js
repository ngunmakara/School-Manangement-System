import { beforeEach, describe, expect, it } from 'vitest'
import {
  AUTH_STORAGE_KEY,
  clearStoredAuth,
  getStoredAccessToken,
  isAuthExpired,
  readStoredAuth,
  writeStoredAuth,
} from '../../src/utils/authStorage'

const future = () => new Date(Date.now() + 60 * 60 * 1000).toISOString()
const past = () => new Date(Date.now() - 60 * 1000).toISOString()

const user = {
  id: 7,
  name: 'Amara Mensah',
  email: 'amara@example.edu',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('auth storage', () => {
  it('stores, reads, and clears a normalized session', () => {
    expect(
      writeStoredAuth({
        token: '  token-123  ',
        tokenType: 'Bearer',
        expiresAt: future(),
        user,
      }),
    ).toBe(true)

    const stored = readStoredAuth()
    expect(stored).toMatchObject({
      token: 'token-123',
      tokenType: 'Bearer',
      user: {
        id: '7',
        name: 'Amara Mensah',
        email: 'amara@example.edu',
      },
    })

    clearStoredAuth()
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
    expect(readStoredAuth()).toBeNull()
  })

  it('rejects sessions without a token and recovers malformed storage', () => {
    expect(writeStoredAuth({ token: '' })).toBe(false)
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()

    window.localStorage.setItem(AUTH_STORAGE_KEY, '{bad-json')
    expect(readStoredAuth()).toBeNull()
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('detects expired sessions and only returns valid stored access tokens', () => {
    writeStoredAuth({ token: 'expired-token', expiresAt: past(), user })
    expect(isAuthExpired(readStoredAuth())).toBe(true)
    expect(getStoredAccessToken()).toBe('')

    writeStoredAuth({ token: 'valid-token', expiresAt: future(), user })
    expect(isAuthExpired(readStoredAuth())).toBe(false)
    expect(getStoredAccessToken()).toBe('valid-token')
  })

  it('supports an explicit clock for expiry checks', () => {
    const session = { expiresAt: '2026-01-01T00:00:00.000Z' }
    expect(isAuthExpired(session, Date.parse('2025-12-31T23:59:59.000Z'))).toBe(false)
    expect(isAuthExpired(session, Date.parse('2026-01-01T00:00:00.000Z'))).toBe(true)
  })
})
