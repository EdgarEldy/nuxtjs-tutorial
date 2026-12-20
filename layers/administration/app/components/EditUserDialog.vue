<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useUpdateUserMutation } from '../composables/useUserMutations'
import { useUser } from '../composables/useUsers'
import type { UserResponse } from '../types/users'

const props = defineProps<{ modelValue: boolean; user: UserResponse | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const schema = z.object({ username: z.string().trim().min(3).max(50), email: z.string().email() })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ username: '', email: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const mutation = useUpdateUserMutation()
const userId = computed(() => props.modelValue ? props.user?.id ?? null : null)
const { refetch: refetchUser } = useUser(userId)
const rules = {
  username: [(value: string) => schema.shape.username.safeParse(value).success || 'Username must be 3 to 50 characters'],
  email: [(value: string) => schema.shape.email.safeParse(value).success || 'Enter a valid email address'],
}

watch([() => props.modelValue, () => props.user?.id], ([open]) => {
  if (!open || !props.user) return
  values.username = props.user.username
  values.email = props.user.email
  fieldErrors.value = {}
  message.value = ''
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/** Validates and submits only username and email; backend 400 and 422 feedback remains in the dialog. */
async function submit(): Promise<void> {
  if (!props.user || mutation.isPending.value) return
  fieldErrors.value = {}
  message.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  try {
    await mutation.mutateAsync({ id: props.user.id, request: { username: values.username, email: values.email } })
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (['FORBIDDEN', 'UNAUTHENTICATED', 'NOT_FOUND'].includes(error.kind)) return
      fieldErrors.value = error.fieldErrors ?? {}
      message.value = ['SERVER', 'NETWORK'].includes(error.kind) ? 'Unable to save. Please try again.' : error.message
    } else message.value = 'Unable to save. Please try again.'
  }
}

/** Reloads the user after a 409 conflict and replaces stale form values. */
async function reload(): Promise<void> {
  if (userId.value === null) return
  const result = await refetchUser()
  if (result.isSuccess && result.data) {
    values.username = result.data.username
    values.email = result.data.email
    fieldErrors.value = {}
    message.value = ''
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" aria-labelledby="edit-user-title" :persistent="mutation.isPending.value" max-width="500" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title id="edit-user-title" class="pa-6 pb-2">Edit user</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">
          {{ message }}
          <v-btn v-if="message.includes('modified')" variant="text" title="Reload latest user" aria-label="Reload latest user" @click="reload">Reload</v-btn>
        </v-alert>
        <v-form id="edit-user-form" ref="form" @submit.prevent="submit">
          <v-text-field v-model="values.username" label="Username" variant="outlined" :rules="rules.username" :error-messages="fieldErrors.username" />
          <v-text-field v-model="values.email" label="Email" type="email" variant="outlined" :rules="rules.email" :error-messages="fieldErrors.email" />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="mutation.isPending.value" title="Cancel editing user" aria-label="Cancel editing user" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="edit-user-form" color="primary" variant="flat" :loading="mutation.isPending.value" title="Save user changes" aria-label="Save user changes">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
