<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const fieldErrors = ref({})
const formError = ref('')

const isSubmitting = computed(() => authStore.loginState === 'loading')

function getFieldError(field) {
  const error = fieldErrors.value[field]
  if (Array.isArray(error)) return error[0] || ''
  return error || ''
}

function clearFieldError(field) {
  if (!fieldErrors.value[field]) return
  const next = { ...fieldErrors.value }
  delete next[field]
  fieldErrors.value = next
}

function validateForm() {
  const errors = {}

  if (!email.value.trim()) {
    errors.email = ['Enter your email address.']
  } else if (!EMAIL_PATTERN.test(email.value.trim())) {
    errors.email = ['Enter a valid email address.']
  }

  if (!password.value) {
    errors.password = ['Enter your password.']
  }

  fieldErrors.value = errors
  return !Object.keys(errors).length
}

function resolveRedirect() {
  const target = route.query.redirect

  if (typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//')) {
    return '/dashboard'
  }

  if (target === '/login' || target.startsWith('/login?')) {
    return '/dashboard'
  }

  return target
}

async function submitLogin() {
  if (isSubmitting.value) return

  formError.value = ''

  if (!validateForm()) return

  const result = await authStore.login({
    email: email.value.trim(),
    password: password.value,
    deviceName: 'CampusHub Web',
  })

  if (result.ok) {
    await router.replace(resolveRedirect())
    return
  }

  const errors = result.error?.errors || {}
  fieldErrors.value = errors
  formError.value = Object.keys(errors).length
    ? ''
    : result.error?.message || 'Sign in could not be completed. Please try again.'
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-shell">
      <section class="auth-intro" aria-labelledby="auth-brand-title">
        <div class="auth-brand">
          <span class="auth-brand-icon" aria-hidden="true">
            <i class="bi bi-mortarboard-fill"></i>
          </span>
          <span>
            <strong id="auth-brand-title">CampusHub</strong>
            <small>University management system</small>
          </span>
        </div>

        <div class="auth-copy">
          <span class="auth-eyebrow">Secure campus operations</span>
          <h1>Welcome back</h1>
          <p>
            Sign in with your CampusHub account to manage students, courses, attendance, and campus
            operations from one place.
          </p>
        </div>

        <ul class="auth-points">
          <li>
            <i class="bi bi-shield-check" aria-hidden="true"></i>
            <span>
              <strong>Token-based access</strong>
              <small>Your session is authenticated by Laravel Sanctum.</small>
            </span>
          </li>
          <li>
            <i class="bi bi-lock" aria-hidden="true"></i>
            <span>
              <strong>Session expiry</strong>
              <small>Access tokens expire automatically and require a fresh sign in.</small>
            </span>
          </li>
          <li>
            <i class="bi bi-cloud-check" aria-hidden="true"></i>
            <span>
              <strong>Live campus data</strong>
              <small>Server-backed modules stay connected to the CampusHub API.</small>
            </span>
          </li>
        </ul>
      </section>

      <main class="auth-card">
        <div class="auth-card-head">
          <span class="auth-eyebrow">Account access</span>
          <h2>Sign in</h2>
          <p>Use the credentials provided by your institution administrator.</p>
        </div>

        <div v-if="formError" class="ch-alert is-danger" role="alert">
          <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{{ formError }}</span>
        </div>

        <form class="auth-form" novalidate @submit.prevent="submitLogin">
          <div class="form-field">
            <label class="form-label" for="login-email">Email address</label>
            <input
              id="login-email"
              v-model="email"
              type="email"
              class="form-control"
              :class="{ 'is-invalid': getFieldError('email') }"
              placeholder="you@institution.edu"
              autocomplete="username"
              :aria-invalid="getFieldError('email') ? 'true' : 'false'"
              :aria-describedby="getFieldError('email') ? 'login-email-error' : undefined"
              @input="clearFieldError('email')"
            />
            <p v-if="getFieldError('email')" id="login-email-error" class="field-error">
              {{ getFieldError('email') }}
            </p>
          </div>

          <div class="form-field">
            <label class="form-label" for="login-password">Password</label>
            <input
              id="login-password"
              v-model="password"
              type="password"
              class="form-control"
              :class="{ 'is-invalid': getFieldError('password') }"
              placeholder="Enter your password"
              autocomplete="current-password"
              :aria-invalid="getFieldError('password') ? 'true' : 'false'"
              :aria-describedby="getFieldError('password') ? 'login-password-error' : undefined"
              @input="clearFieldError('password')"
            />
            <p v-if="getFieldError('password')" id="login-password-error" class="field-error">
              {{ getFieldError('password') }}
            </p>
          </div>

          <div class="auth-links-row">
            <RouterLink class="auth-link" :to="{ name: 'forgot-password' }">Forgot password?</RouterLink>
          </div>

          <button
            type="submit"
            class="btn-ch btn-ch-primary auth-submit"
            :disabled="isSubmitting"
            :aria-busy="isSubmitting ? 'true' : 'false'"
          >
            <i
              class="bi"
              :class="isSubmitting ? 'bi-arrow-repeat' : 'bi-box-arrow-in-right'"
              aria-hidden="true"
            ></i>
            {{ isSubmitting ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>

        <p class="auth-footnote">
          <i class="bi bi-info-circle" aria-hidden="true"></i>
          Credentials are verified by the CampusHub API. Contact your administrator if you cannot
          access your account.
        </p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: clamp(20px, 4vw, 48px);
  background:
    radial-gradient(circle at 12% 12%, rgba(79, 91, 213, 0.18), transparent 34%),
    radial-gradient(circle at 88% 88%, rgba(18, 138, 107, 0.1), transparent 30%), #eef1f8;
}

.auth-shell {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(340px, 0.9fr);
  width: min(1080px, 100%);
  overflow: hidden;
  border: 1px solid var(--ch-border);
  border-radius: 24px;
  background: var(--ch-surface);
  box-shadow: var(--ch-shadow-lg);
}

.auth-intro {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 34px;
  overflow: hidden;
  padding: 48px;
  background: linear-gradient(145deg, #0d1730, #16223f 58%, #29376f);
  color: #fff;
}

.auth-intro::after {
  content: '';
  position: absolute;
  right: -120px;
  bottom: -150px;
  width: 360px;
  height: 360px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(121, 133, 255, 0.32), transparent 68%);
  pointer-events: none;
}

.auth-brand,
.auth-points li,
.auth-footnote {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}

.auth-brand {
  position: relative;
  z-index: 1;
  align-items: center;
}

.auth-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex: 0 0 42px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-size: 19px;
}

.auth-brand strong {
  display: block;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
}

.auth-brand small {
  display: block;
  margin-top: 2px;
  color: #aeb9d4;
  font-size: 10.5px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.auth-copy {
  position: relative;
  z-index: 1;
  max-width: 460px;
}

.auth-eyebrow {
  display: inline-flex;
  margin-bottom: 8px;
  color: var(--ch-primary);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.auth-intro .auth-eyebrow {
  color: #aab5ff;
}

.auth-copy h1 {
  color: #fff;
  font-size: clamp(32px, 4vw, 48px);
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.06;
}

.auth-copy p {
  margin-top: 14px;
  color: #b9c2d8;
  font-size: 13px;
  line-height: 1.65;
}

.auth-points {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 14px;
  margin: auto 0 0;
  padding: 0;
  list-style: none;
}

.auth-points li {
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.045);
}

.auth-points .bi {
  margin-top: 1px;
  color: #9faaff;
  font-size: 15px;
}

.auth-points strong,
.auth-points small {
  display: block;
}

.auth-points strong {
  color: #f3f5fb;
  font-size: 11.5px;
  font-weight: 650;
}

.auth-points small {
  margin-top: 2px;
  color: #9ea9c3;
  font-size: 10.5px;
  line-height: 1.45;
}

.auth-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 48px;
}

.auth-card-head {
  margin-bottom: 22px;
}

.auth-card-head h2 {
  font-size: 27px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.15;
}

.auth-card-head p {
  margin-top: 6px;
  color: var(--ch-muted);
  font-size: 12.5px;
  line-height: 1.55;
}

.auth-form {
  display: grid;
  gap: 16px;
}

.auth-form .form-control {
  min-height: 42px;
  padding: 9px 12px;
  font-size: 13px;
}

.auth-submit {
  width: 100%;
  min-height: 42px;
  margin-top: 4px;
  padding: 10px 14px;
  font-size: 13px;
}

.auth-submit:disabled {
  cursor: wait;
  opacity: 0.75;
}

.auth-submit .bi-arrow-repeat {
  animation: ch-spin 1s linear infinite;
}

.auth-footnote {
  margin-top: 22px;
  color: var(--ch-muted);
  font-size: 10.5px;
  line-height: 1.5;
}

.auth-footnote .bi {
  margin-top: 1px;
  color: var(--ch-info);
  font-size: 12px;
}

@media (max-width: 860px) {
  .auth-shell {
    grid-template-columns: 1fr;
    width: min(520px, 100%);
  }

  .auth-intro,
  .auth-card {
    padding: 32px;
  }

  .auth-intro {
    gap: 24px;
  }

  .auth-points {
    display: none;
  }
}

@media (max-width: 520px) {
  .auth-page {
    padding: 14px;
  }

  .auth-shell {
    border-radius: 18px;
  }

  .auth-intro,
  .auth-card {
    padding: 26px 22px;
  }

  .auth-copy h1 {
    font-size: 32px;
  }
}
</style>
