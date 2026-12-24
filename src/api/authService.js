import client, { extractApiError } from './client'

const DEFAULT_DEVICE_NAME = 'CampusHub Web'

export async function login({ email, password, deviceName = DEFAULT_DEVICE_NAME } = {}) {
  try {
    const response = await client.post(
      '/api/login',
      { email, password, deviceName },
      { skipUnauthorizedHandler: true },
    )
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function fetchCurrentUser() {
  try {
    const response = await client.get('/api/user')
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function logout() {
  try {
    const response = await client.post('/api/logout')
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function forgotPassword(email) {
  try {
    const response = await client.post('/api/forgot-password', { email })
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function resetPassword({ token, email, password, password_confirmation }) {
  try {
    const response = await client.post('/api/reset-password', {
      token,
      email,
      password,
      password_confirmation,
    })
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function updateProfile({ name, email }) {
  try {
    const response = await client.patch('/api/user/profile', { name, email })
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}

export async function updatePassword({ current_password, password, password_confirmation }) {
  try {
    const response = await client.put('/api/user/password', {
      current_password,
      password,
      password_confirmation,
    })
    return response.data
  } catch (error) {
    throw extractApiError(error)
  }
}
