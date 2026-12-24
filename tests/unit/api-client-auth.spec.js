import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import client, { setAuthTokenProvider, setUnauthorizedHandler } from '../../src/api/client'
import { writeStoredAuth } from '../../src/utils/authStorage'

const originalAdapter = client.defaults.adapter

function captureAdapter(store) {
  return async (config) => {
    store.config = config
    return {
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }
}

function unauthorizedAdapter(config) {
  const error = new Error('Request failed with status code 401')
  error.config = config
  error.response = {
    status: 401,
    data: { message: 'Unauthenticated.' },
    headers: {},
    config,
  }
  return Promise.reject(error)
}

beforeEach(() => {
  window.localStorage.clear()
  setAuthTokenProvider(null)
  setUnauthorizedHandler(null)
  client.defaults.adapter = originalAdapter
})

afterEach(() => {
  client.defaults.adapter = originalAdapter
  setAuthTokenProvider(null)
  setUnauthorizedHandler(null)
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('API client authentication', () => {
  it('attaches the token from the auth store provider', async () => {
    const captured = {}
    client.defaults.adapter = captureAdapter(captured)
    setAuthTokenProvider(() => 'provider-token')

    await client.get('/api/user')

    expect(captured.config.headers.Authorization).toBe('Bearer provider-token')
  })

  it('falls back to a valid token in browser storage', async () => {
    const captured = {}
    client.defaults.adapter = captureAdapter(captured)
    writeStoredAuth({
      token: 'stored-token',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      user: { id: 1, name: 'Test User', email: 'test@example.edu' },
    })

    await client.get('/api/user')

    expect(captured.config.headers.Authorization).toBe('Bearer stored-token')
  })

  it('calls the unauthorized handler for protected 401 responses', async () => {
    const handler = vi.fn()
    client.defaults.adapter = unauthorizedAdapter
    setUnauthorizedHandler(handler)

    await expect(client.get('/api/user')).rejects.toBeTruthy()

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('does not redirect on login 401 responses', async () => {
    const handler = vi.fn()
    client.defaults.adapter = unauthorizedAdapter
    setUnauthorizedHandler(handler)

    await expect(
      client.post('/api/login', {}, { skipUnauthorizedHandler: true }),
    ).rejects.toBeTruthy()

    expect(handler).not.toHaveBeenCalled()
  })
})
