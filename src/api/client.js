import axios from 'axios'
import { getStoredAccessToken } from '../utils/authStorage'

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8081'

let authTokenProvider = null
let unauthorizedHandler = null

export function setAuthTokenProvider(provider) {
  authTokenProvider = typeof provider === 'function' ? provider : null
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null
}

const client = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
})

client.interceptors.request.use((config) => {
  const token = authTokenProvider ? authTokenProvider() : getStoredAccessToken()

  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && !error.config?.skipUnauthorizedHandler) {
      unauthorizedHandler?.()
    }
    return Promise.reject(error)
  },
)

export function extractApiError(error) {
  if (error?.response) {
    const { status, data } = error.response
    const errors =
      data && typeof data.errors === 'object' && data.errors !== null ? data.errors : {}
    return {
      status,
      message:
        (data && data.message) || `The server returned an unexpected error (HTTP ${status}).`,
      errors,
    }
  }

  if (error?.request) {
    return { status: 0, message: 'Could not reach the CampusHub server.', errors: {} }
  }

  return { status: 0, message: error?.message || 'Unexpected client error.', errors: {} }
}

export default client
