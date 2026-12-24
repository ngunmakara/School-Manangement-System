import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import router from '../../src/router'
import { writeStoredAuth } from '../../src/utils/authStorage'

const validSession = () => ({
  token: 'valid-token',
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  user: { id: 1, name: 'Test User', email: 'test@example.edu' },
})

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('authentication router guard', () => {
  it('redirects unauthenticated application navigation to login', async () => {
    await router.push('/students')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/students')
  })

  it('keeps authenticated users out of guest routes', async () => {
    writeStoredAuth(validSession())

    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('dashboard')

    await router.push('/forgot-password')
    expect(router.currentRoute.value.name).toBe('dashboard')

    await router.push('/reset-password?token=abc&email=a%40b.com')
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it('redirects users with expired sessions to login', async () => {
    writeStoredAuth({
      ...validSession(),
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    })

    await router.push('/students')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/students')
  })
})
