import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LoginView from '../../src/views/LoginView.vue'
import { useAuthStore } from '../../src/stores/auth'

let pinia
let router

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/login',
        name: 'login',
        component: LoginView,
      },
      {
        path: '/forgot-password',
        name: 'forgot-password',
        component: { template: '<div />' },
      },
      {
        path: '/reset-password',
        name: 'reset-password',
        component: { template: '<div />' },
      },
      {
        path: '/dashboard',
        name: 'dashboard',
        component: { template: '<div />' },
      },
      {
        path: '/students',
        name: 'students',
        component: { template: '<div />' },
      },
    ],
  })
}

async function mountLogin(path = '/login') {
  router = createTestRouter()
  await router.push(path)
  await router.isReady()

  return mount(LoginView, {
    global: {
      plugins: [pinia, router],
    },
  })
}

beforeEach(() => {
  window.localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
})

describe('LoginView', () => {
  it('validates required fields before calling the auth store', async () => {
    const wrapper = await mountLogin()
    const loginSpy = vi.spyOn(useAuthStore(), 'login')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Enter your email address.')
    expect(wrapper.text()).toContain('Enter your password.')
    expect(loginSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('signs in and redirects to the requested application route', async () => {
    const wrapper = await mountLogin('/login?redirect=/students')
    const store = useAuthStore()
    const loginSpy = vi.spyOn(store, 'login').mockResolvedValue({
      ok: true,
      user: { id: '7', name: 'Amara Mensah', email: 'amara@example.edu' },
    })

    await wrapper.get('#login-email').setValue('amara@example.edu')
    await wrapper.get('#login-password').setValue('secret')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(loginSpy).toHaveBeenCalledWith({
      email: 'amara@example.edu',
      password: 'secret',
      deviceName: 'CampusHub Web',
    })
    expect(router.currentRoute.value.name).toBe('students')
    wrapper.unmount()
  })

  it('shows backend field errors returned for invalid credentials', async () => {
    const wrapper = await mountLogin()
    const store = useAuthStore()
    vi.spyOn(store, 'login').mockResolvedValue({
      ok: false,
      error: {
        status: 422,
        message: 'These credentials do not match our records.',
        errors: { email: ['These credentials do not match our records.'] },
      },
    })

    await wrapper.get('#login-email').setValue('wrong@example.edu')
    await wrapper.get('#login-password').setValue('wrong-password')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#login-email-error').text()).toContain(
      'These credentials do not match our records.',
    )
    expect(router.currentRoute.value.name).toBe('login')
    wrapper.unmount()
  })

  it('shows a general error when the server cannot be reached', async () => {
    const wrapper = await mountLogin()
    const store = useAuthStore()
    vi.spyOn(store, 'login').mockResolvedValue({
      ok: false,
      error: {
        status: 0,
        message: 'Could not reach the CampusHub server.',
        errors: {},
      },
    })

    await wrapper.get('#login-email').setValue('amara@example.edu')
    await wrapper.get('#login-password').setValue('secret')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Could not reach the CampusHub server.')
    wrapper.unmount()
  })
})
