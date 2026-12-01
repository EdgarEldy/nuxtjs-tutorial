<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useRegisterMutation } from '../composables/useAuthMutations'
import PasswordVisibilityToggle from '../components/PasswordVisibilityToggle.vue'

// The auth layout supplies the shared centered card.
definePageMeta({ layout: 'auth', middleware: [] })
const schema = z.object({
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().min(1),
  username: z.string().trim().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(1),
  confirm_password: z.string().min(1),
})
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ first_name: '', last_name: '', username: '', email: '', password: '', confirm_password: '' })
const form = ref<VForm>()
const passwordVisible = ref(false)
const confirmPasswordVisible = ref(false)
const fieldErrors = ref<Record<string, string>>({})
const errorMessage = ref('')
const mutation = useRegisterMutation()
const rules = {
  first_name: [(v: string) => schema.shape.first_name.safeParse(v).success || 'First name is required'],
  last_name: [(v: string) => schema.shape.last_name.safeParse(v).success || 'Last name is required'],
  username: [(v: string) => schema.shape.username.safeParse(v).success || 'Username must be 3 to 50 characters'],
  email: [(v: string) => schema.shape.email.safeParse(v).success || 'Enter a valid email address'],
  password: [(v: string) => schema.shape.password.safeParse(v).success || 'Password is required'],
  confirm_password: [(v: string) => Boolean(v) && v === values.password || 'Passwords must match'],
}

/**
 * Retains API field errors and carries the email to the activation step.
 * @returns A promise that settles after registration or inline error handling.
 */
async function submit(): Promise<void> {
  fieldErrors.value = {}
  errorMessage.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid || mutation.isPending.value) return
  try {
    await mutation.mutateAsync({ ...values })
    values.password = ''
    values.confirm_password = ''
    await navigateTo({ path: '/activate-account', query: { email: values.email } })
  } catch (error) {
    if (error instanceof AppError) {
      fieldErrors.value = error.fieldErrors ?? {}
      errorMessage.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to create your account. Please try again.' : error.message
    } else errorMessage.value = 'Unable to create your account. Please try again.'
  } finally {
    // Vue Query otherwise retains submitted passwords in mutation variables.
    mutation.reset()
  }
}
</script>

<template>
  <div>
    <h1>Create account</h1>
    <p class="mb-6">Fill in your details to get started</p>
    <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-5">{{ errorMessage }}</v-alert>
    <v-form ref="form" @submit.prevent="submit">
      <v-text-field v-model="values.first_name" label="First name" autocomplete="given-name" variant="outlined" :rules="rules.first_name" :error-messages="fieldErrors.first_name" />
      <v-text-field v-model="values.last_name" label="Last name" autocomplete="family-name" variant="outlined" :rules="rules.last_name" :error-messages="fieldErrors.last_name" />
      <v-text-field v-model="values.email" label="Email" type="email" autocomplete="email" variant="outlined" :rules="rules.email" :error-messages="fieldErrors.email" />
      <v-text-field v-model="values.username" label="Username" autocomplete="username" variant="outlined" :rules="rules.username" :error-messages="fieldErrors.username" />
      <v-text-field v-model="values.password" label="Password" :type="passwordVisible ? 'text' : 'password'" autocomplete="new-password" variant="outlined" :rules="rules.password" :error-messages="fieldErrors.password">
        <template #append-inner><PasswordVisibilityToggle :visible="passwordVisible" label="Password" @toggle="passwordVisible = !passwordVisible" /></template>
      </v-text-field>
      <v-text-field v-model="values.confirm_password" label="Confirm password" :type="confirmPasswordVisible ? 'text' : 'password'" autocomplete="new-password" variant="outlined" :rules="rules.confirm_password" :error-messages="fieldErrors.confirm_password">
        <template #append-inner><PasswordVisibilityToggle :visible="confirmPasswordVisible" label="Confirm password" @toggle="confirmPasswordVisible = !confirmPasswordVisible" /></template>
      </v-text-field>
      <v-btn type="submit" color="primary" block :loading="mutation.isPending.value" :disabled="mutation.isPending.value">Create account</v-btn>
    </v-form>
    <p class="text-center mt-6">Already have an account? <NuxtLink to="/login">Sign in</NuxtLink></p>
  </div>
</template>
