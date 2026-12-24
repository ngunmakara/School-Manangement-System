import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './style.css'
import App from './App.vue'
import router from './router'
import { setAuthTokenProvider, setUnauthorizedHandler } from './api/client'
import { useAuthStore } from './stores/auth'
import { useToast } from './composables/useToast'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)

const authStore = useAuthStore(pinia)
const { push: toast } = useToast()

setAuthTokenProvider(() => authStore.getAccessToken())

setUnauthorizedHandler(() => {
  const hadSession = authStore.isAuthenticated
  authStore.handleUnauthorized()

  if (hadSession) {
    toast({
      variant: 'warning',
      title: 'Session expired',
      message: 'Please sign in again to continue.',
    })
  }

  const current = router.currentRoute.value
  if (current.name !== 'login') {
    router.replace({
      name: 'login',
      query: current.fullPath && current.fullPath !== '/' ? { redirect: current.fullPath } : {},
    })
  }
})

app.use(router)

router.isReady().finally(() => {
  authStore.initialize().catch(() => {})
  app.mount('#app')
})
