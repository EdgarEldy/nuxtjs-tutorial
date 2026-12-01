<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useForgotPasswordMutation } from '../composables/useAuthMutations'

// Nuxt resolves the auth layout from this static page metadata.
definePageMeta({ layout: 'auth', middleware: [] })
const schema = z.object({ email: z.string().email() })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ email: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const errorMessage = ref('')
const sent = ref(false)
const mutation = useForgotPasswordMutation()
const emailRules = [(v: string) => schema.shape.email.safeParse(v).success || 'Enter a valid email address']

/**
 * Shows the same confirmation for any successful recovery request.
 * @returns A promise that settles after the request or transport error.
 */
async function submit(): Promise<void> {
  fieldErrors.value = {}
  errorMessage.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid || mutation.isPending.value) return
  try {
    await mutation.mutateAsync({ ...values })
    sent.value = true
  } catch (error) {
    if (error instanceof AppError) {
      fieldErrors.value = error.fieldErrors ?? {}
      errorMessage.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to send the request. Please try again.' : error.message
    } else errorMessage.value = 'Unable to send the request. Please try again.'
  } finally {
    mutation.reset()
  }
}
</script>

<template>
  <div>
    <h1>Reset password</h1>
    <p class="mb-6">Enter your email and we'll send you a reset link</p>
    <v-alert v-if="sent" type="success" variant="tonal">If an account exists for this email, a reset link has been sent.</v-alert>
    <template v-else>
      <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-5">{{ errorMessage }}</v-alert>
      <v-form ref="form" @submit.prevent="submit">
        <v-text-field v-model="values.email" label="Email" type="email" autocomplete="email" variant="outlined" :rules="emailRules" :error-messages="fieldErrors.email" />
        <v-btn type="submit" color="primary" block :loading="mutation.isPending.value" :disabled="mutation.isPending.value">Send reset link</v-btn>
      </v-form>
    </template>
    <p class="text-center mt-6"><NuxtLink to="/login">Back to sign in</NuxtLink></p>
  </div>
</template>
