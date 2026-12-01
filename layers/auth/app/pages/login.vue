<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import { safeReturnUrl } from '../../../../app/utils/returnUrl'
import { useLoginMutation } from '../composables/useAuthMutations'
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle.vue'

// Nuxt reads page metadata at build time to select the auth layout.
definePageMeta({ layout: 'auth', middleware: [] })

const schema = z.object({ email: z.string().email(), password: z.string().min(1) })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ email: '', password: '' })
const form = ref<VForm>()
const rememberMe = ref(true)
const passwordVisible = ref(false)
const submitting = ref(false)
const fieldErrors = ref<Record<string, string>>({})
const errorMessage = ref('')
const mutation = useLoginMutation()
const auth = useAuthStore()
const { $session } = useNuxtApp()
// Nuxt's route composable reads the current navigation without importing vue-router.
const route = useRoute()
const rules = {
  email: [(value: string) => schema.shape.email.safeParse(value).success || 'Enter a valid email address'],
  password: [(value: string) => schema.shape.password.safeParse(value).success || 'Password is required'],
}

/**
 * Preserves inline login errors and rejects stale responses after a session change.
 * @returns A promise that settles after validation and navigation.
 */
async function submit(): Promise<void> {
  if (submitting.value) return
  // Keep the entire login and verification sequence exclusive, not just the mutation.
  submitting.value = true
  const revision = auth.sessionRevision
  try {
    fieldErrors.value = {}
    errorMessage.value = ''
    await nextTick()
    if (!(await form.value?.validate())?.valid) return
    const response = await mutation.mutateAsync({ ...values })
    if (revision !== auth.sessionRevision) return
    if (!auth.setToken(response.access_token, rememberMe.value)) {
      errorMessage.value = 'Unable to establish a valid session. Please try again.'
      return
    }
    const newRevision = auth.sessionRevision
    // Login does not remount Nuxt, so a new session must be verified explicitly.
    const verified = await $session.verify()
    if (newRevision !== auth.sessionRevision) return
    if (!verified) {
      errorMessage.value = 'Session verification failed. Please sign in again.'
      return
    }
    values.password = ''
    // navigateTo uses Nuxt's router; the destination must remain a local path.
    await navigateTo(safeReturnUrl(route.query.returnUrl, '/categories'))
  } catch (error) {
    if (revision !== auth.sessionRevision) return
    if (error instanceof AppError) {
      fieldErrors.value = error.fieldErrors ?? {}
      errorMessage.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to sign in. Please try again.' : error.message
    } else errorMessage.value = 'Unable to sign in. Please try again.'
  } finally {
    // Reset releases mutation variables that contain the submitted password.
    mutation.reset()
    submitting.value = false
  }
}
</script>

<template>
  <div>
    <h1>Welcome back</h1>
    <p class="mb-6">Sign in to your account to continue</p>
    <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-5" role="alert">{{ errorMessage }}</v-alert>
    <v-form ref="form" @submit.prevent="submit">
      <v-text-field v-model="values.email" label="Email" type="email" autocomplete="email" variant="outlined" :rules="rules.email" :error-messages="fieldErrors.email" />
      <v-text-field v-model="values.password" label="Password" :type="passwordVisible ? 'text' : 'password'" autocomplete="current-password" variant="outlined" :rules="rules.password" :error-messages="fieldErrors.password">
        <template #append-inner>
          <PasswordVisibilityToggle :visible="passwordVisible" label="Password" @toggle="passwordVisible = !passwordVisible" />
        </template>
      </v-text-field>
      <v-checkbox v-model="rememberMe" label="Remember me" density="compact" hide-details />
      <div class="text-right mb-5"><NuxtLink to="/forgot-password">Forgot password?</NuxtLink></div>
      <v-btn type="submit" color="primary" block :loading="submitting" :disabled="submitting">Sign in</v-btn>
    </v-form>
    <p class="text-center mt-6">Don't have an account? <NuxtLink to="/register">Create one</NuxtLink></p>
  </div>
</template>
