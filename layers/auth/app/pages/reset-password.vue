<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useResetPasswordMutation } from '../composables/useAuthMutations'
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle.vue'

// Nuxt associates this route with the authentication layout at build time.
definePageMeta({ layout: 'auth', middleware: [] })
const schema = z.object({ new_password: z.string().min(1), confirm_password: z.string().min(1) })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ new_password: '', confirm_password: '' })
const form = ref<VForm>()
const passwordVisible = ref(false)
const confirmPasswordVisible = ref(false)
const fieldErrors = ref<Record<string, string>>({})
const errorMessage = ref('')
const route = useRoute()
const mutation = useResetPasswordMutation()
const rules = {
  new_password: [(v: string) => schema.shape.new_password.safeParse(v).success || 'Password is required'],
  confirm_password: [(v: string) => Boolean(v) && v === values.new_password || 'Passwords must match'],
}

/**
 * Keeps the token in the query and removes it from navigation history after success.
 * @returns A promise that settles after resetting or displaying an error.
 */
async function submit(): Promise<void> {
  fieldErrors.value = {}
  errorMessage.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid || mutation.isPending.value) return
  const token = route.query.token
  if (typeof token !== 'string' || !token) {
    errorMessage.value = 'This reset link is invalid. Please request a new one.'
    return
  }
  try {
    await mutation.mutateAsync({ token, request: { ...values } })
    values.new_password = ''
    values.confirm_password = ''
    await navigateTo('/login', { replace: true })
  } catch (error) {
    if (error instanceof AppError) {
      fieldErrors.value = error.fieldErrors ?? {}
      errorMessage.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to reset your password. Please try again.' : error.message
    } else errorMessage.value = 'Unable to reset your password. Please try again.'
  } finally {
    // Drop the reset token and passwords from mutation state.
    mutation.reset()
  }
}
</script>

<template>
  <div>
    <h1>Reset password</h1>
    <p class="mb-6">Choose a new password for your account</p>
    <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-5">{{ errorMessage }}</v-alert>
    <v-form ref="form" @submit.prevent="submit">
      <v-text-field v-model="values.new_password" label="New password" :type="passwordVisible ? 'text' : 'password'" autocomplete="new-password" variant="outlined" :rules="rules.new_password" :error-messages="fieldErrors.new_password">
        <template #append-inner><PasswordVisibilityToggle :visible="passwordVisible" label="New password" @toggle="passwordVisible = !passwordVisible" /></template>
      </v-text-field>
      <v-text-field v-model="values.confirm_password" label="Confirm password" :type="confirmPasswordVisible ? 'text' : 'password'" autocomplete="new-password" variant="outlined" :rules="rules.confirm_password" :error-messages="fieldErrors.confirm_password">
        <template #append-inner><PasswordVisibilityToggle :visible="confirmPasswordVisible" label="Confirm password" @toggle="confirmPasswordVisible = !confirmPasswordVisible" /></template>
      </v-text-field>
      <v-btn type="submit" color="primary" block :loading="mutation.isPending.value" :disabled="mutation.isPending.value">Reset password</v-btn>
    </v-form>
    <p class="text-center mt-6"><NuxtLink to="/login">Back to sign in</NuxtLink></p>
  </div>
</template>
