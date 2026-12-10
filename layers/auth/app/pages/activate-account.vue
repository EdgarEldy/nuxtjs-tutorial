<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useActivateAccountMutation } from '../composables/useAuthMutations'

// Nuxt associates this route with the shared authentication layout.
definePageMeta({ layout: 'auth', middleware: [] })
const schema = z.object({ email: z.string().email(), activation_code: z.string().regex(/^\d{6}$/) })
type FormValues = z.infer<typeof schema>
const route = useRoute()
const values = reactive<FormValues>({ email: typeof route.query.email === 'string' ? route.query.email : '', activation_code: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const errorMessage = ref('')
const mutation = useActivateAccountMutation()
const rules = {
  email: [(v: string) => schema.shape.email.safeParse(v).success || 'Enter a valid email address'],
  activation_code: [(v: string) => schema.shape.activation_code.safeParse(v).success || 'Enter the 6-digit code'],
}

/**
 * Submits the email and OTP while keeping invalid-code errors on the form.
 * @returns A promise that settles after activation or error handling.
 */
async function submit(): Promise<void> {
  fieldErrors.value = {}
  errorMessage.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid || mutation.isPending.value) return
  try {
    await mutation.mutateAsync({ ...values })
    values.activation_code = ''
    await navigateTo('/login')
  } catch (error) {
    if (error instanceof AppError) {
      fieldErrors.value = error.fieldErrors ?? {}
      errorMessage.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to activate your account. Please try again.' : error.message
    } else errorMessage.value = 'Unable to activate your account. Please try again.'
  } finally {
    // Drop the one-time code from the mutation observer.
    mutation.reset()
  }
}
</script>

<template>
  <div>
    <h1>Check your email</h1>
    <p class="mb-6">Enter the 6-digit code sent to your email</p>
    <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-5">{{ errorMessage }}</v-alert>
    <v-form ref="form" @submit.prevent="submit">
      <v-text-field v-model="values.email" label="Email" type="email" autocomplete="email" variant="outlined" :rules="rules.email" :error-messages="fieldErrors.email" />
      <v-text-field v-model="values.activation_code" label="Activation code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" variant="outlined" :rules="rules.activation_code" :error-messages="fieldErrors.activation_code" />
      <v-btn type="submit" color="primary" block :loading="mutation.isPending.value" :disabled="mutation.isPending.value">Activate account</v-btn>
    </v-form>
    <p class="text-center mt-6"><NuxtLink to="/login">Back to sign in</NuxtLink></p>
  </div>
</template>
