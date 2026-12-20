<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import { useUpdateProfileMutation } from '../composables/useProfile'
import type { UserResponse } from '../types/auth'

const props = defineProps<{ modelValue: boolean; user: UserResponse }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; reload: [] }>()
const schema = z.object({ username: z.string().trim().min(3).max(50), email: z.string().email() })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ username: '', email: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const errorMessage = ref('')
const errorKind = ref<AppError['kind'] | null>(null)
const auth = useAuthStore()
const mutation = useUpdateProfileMutation()
const rules = {
  username: [(v: string) => schema.shape.username.safeParse(v).success || 'Username must be 3 to 50 characters'],
  email: [(v: string) => schema.shape.email.safeParse(v).success || 'Enter a valid email address'],
}

// A new draft avoids mutating the parent query's cached object.
watch(() => props.modelValue, (open) => {
  if (open) {
    values.username = props.user.username
    values.email = props.user.email
    fieldErrors.value = {}
    errorMessage.value = ''
    errorKind.value = null
    form.value?.resetValidation()
  }
}, { immediate: true })

/**
 * Keeps actionable errors in the dialog and ignores responses from replaced sessions.
 * @returns A promise that settles after the update.
 */
async function submit(): Promise<void> {
  fieldErrors.value = {}
  errorMessage.value = ''
  errorKind.value = null
  await nextTick()
  if (!(await form.value?.validate())?.valid || mutation.isPending.value || !auth.hasRole('ADMIN')) return
  const revision = auth.sessionRevision
  try {
    await mutation.mutateAsync({ id: props.user.id, request: { ...values } })
    if (revision === auth.sessionRevision) emit('update:modelValue', false)
  } catch (error) {
    if (revision !== auth.sessionRevision) return
    if (error instanceof AppError) {
      fieldErrors.value = error.fieldErrors ?? {}
      errorKind.value = error.kind
      if (error.kind === 'NOT_FOUND') errorMessage.value = 'Profile not found.'
      else if (error.kind === 'SERVER' || error.kind === 'NETWORK') errorMessage.value = 'Unable to update your profile. Please try again.'
      else if (error.kind !== 'FORBIDDEN' && error.kind !== 'UNAUTHENTICATED') errorMessage.value = error.message
    } else errorMessage.value = 'Unable to update your profile. Please try again.'
  } finally {
    mutation.reset()
  }
}

/**
 * Discards the stale draft before requesting the latest account.
 * @returns Nothing; the parent starts the reload.
 */
function reload(): void {
  emit('update:modelValue', false)
  emit('reload')
}
</script>

<template>
  <v-dialog :model-value="modelValue" :persistent="mutation.isPending.value" max-width="500" @update:model-value="emit('update:modelValue', $event)">
    <v-card>
      <v-card-title>Edit profile</v-card-title>
      <v-card-text>
        <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
          {{ errorMessage }}
          <v-btn v-if="errorKind === 'CONFLICT'" variant="text" @click="reload">Reload</v-btn>
        </v-alert>
        <v-form id="edit-profile-form" ref="form" @submit.prevent="submit">
          <v-text-field v-model="values.username" label="Username" autocomplete="username" variant="outlined" class="full-width" :rules="rules.username" :error-messages="fieldErrors.username" />
          <v-text-field v-model="values.email" label="Email" type="email" autocomplete="email" variant="outlined" class="full-width" :rules="rules.email" :error-messages="fieldErrors.email" />
        </v-form>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn :disabled="mutation.isPending.value" variant="text" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="edit-profile-form" color="primary" variant="flat" :loading="mutation.isPending.value" :disabled="mutation.isPending.value">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.full-width { width: 100%; }
</style>
