<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { forgotPassword } from '../api/authService'

const email = ref('')
const fieldErrors = ref({})
const formError = ref('')
const successMessage = ref('')
const submitting = ref(false)

function getFieldError(name) {
  const value = fieldErrors.value[name]
  return Array.isArray(value) ? value[0] : value || ''
}

function clearFieldError(name) {
  if (!fieldErrors.value[name]) return
  const next = { ...fieldErrors.value }
  delete next[name]
  fieldErrors.value = next
}

async function submitRequest() {
  if (submitting.value) return
  formError.value = ''
  successMessage.value = ''
  fieldErrors.value = {}

  const normalized = email.value.trim()
  if (!normalized) {
    fieldErrors.value = { email: ['Enter your email address.'] }
    return
  }

  submitting.value = true
  try {
    const data = await forgotPassword(normalized)
    successMessage.value =
      typeof data?.message === 'string' && data.message
        ? data.message
        : 'If an account exists for that email, a password reset link has been sent.'
    email.value = normalized
  } catch (error) {
    const errors = error?.errors || {}
    fieldErrors.value = errors
    formError.value = Object.keys(errors).length
      ? ''
      : error?.message || 'Could not submit the request. Please try again.'
  } finally {
    submitting.value = false
  }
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
          <span class="auth-eyebrow">Account recovery</span>
          <h1>Reset password</h1>
          <p>Enter your account email. If it exists, we’ll email a reset link.</p>
        </div>
      </section>
      <main class="auth-card">
        <div class="auth-card-head">
          <span class="auth-eyebrow">Forgot password</span>
          <h2>Request reset link</h2>
          <p>We will not reveal whether the email is registered.</p>
        </div>

        <div v-if="successMessage" class="ch-alert is-success" role="status">
          <i class="bi bi-check-circle" aria-hidden="true"></i>
          <span>{{ successMessage }}</span>
        </div>
        <div v-if="formError" class="ch-alert is-danger" role="alert">
          <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{{ formError }}</span>
        </div>

        <form class="auth-form" novalidate @submit.prevent="submitRequest">
          <div class="form-field">
            <label class="form-label" for="forgot-email">Email address</label>
            <input
              id="forgot-email"
              v-model="email"
              type="email"
              class="form-control"
              :class="{ 'is-invalid': getFieldError('email') }"
              placeholder="you@institution.edu"
              autocomplete="username"
              :aria-invalid="getFieldError('email') ? 'true' : 'false'"
              @input="clearFieldError('email')"
            />
            <p v-if="getFieldError('email')" class="field-error">{{ getFieldError('email') }}</p>
          </div>

          <button type="submit" class="btn-ch btn-ch-primary auth-submit" :disabled="submitting">
            <i class="bi" :class="submitting ? 'bi-arrow-repeat' : 'bi-envelope'" aria-hidden="true"></i>
            {{ submitting ? 'Sending…' : 'Send reset link' }}
          </button>
        </form>

        <p class="auth-footnote">
          <RouterLink class="auth-link" :to="{ name: 'login' }">Back to sign in</RouterLink>
        </p>
      </main>
    </div>
  </div>
</template>

<style scoped>
/* Keep styles minimal; reuse global/auth classes where possible */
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
.auth-brand { display: flex; align-items: center; gap: 11px; }
.auth-brand-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-size: 19px;
}
.auth-brand strong { display: block; font-size: 17px; font-weight: 700; }
.auth-brand small { display: block; margin-top: 2px; color: #aeb9d4; font-size: 10.5px; letter-spacing: 0.04em; text-transform: uppercase; }
.auth-copy h1 { color: #fff; font-size: clamp(32px, 4vw, 48px); font-weight: 700; letter-spacing: -0.035em; line-height: 1.06; }
.auth-copy p { margin-top: 14px; color: #b9c2d8; font-size: 13px; line-height: 1.65; }
.auth-eyebrow { display: inline-flex; margin-bottom: 8px; color: #aab5ff; font-size: 10.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
.auth-card { display: flex; flex-direction: column; justify-content: center; padding: 48px; }
.auth-card-head { margin-bottom: 22px; }
.auth-card-head h2 { font-size: 27px; font-weight: 700; letter-spacing: -0.03em; }
.auth-card-head p { margin-top: 6px; color: var(--ch-muted); font-size: 12.5px; }
.auth-form { display: grid; gap: 16px; }
.auth-submit { width: 100%; min-height: 42px; }
.auth-footnote { margin-top: 22px; font-size: 12px; }
.auth-link { color: var(--ch-primary); text-decoration: none; }
.auth-link:hover { text-decoration: underline; }
.ch-alert { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; font-size: 13px; }
.ch-alert.is-success { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
.ch-alert.is-danger { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
.field-error { color: #dc2626; font-size: 12px; margin: 4px 0 0; }
@media (max-width: 860px) {
  .auth-shell { grid-template-columns: 1fr; width: min(520px, 100%); }
  .auth-intro, .auth-card { padding: 32px; }
}
</style>
