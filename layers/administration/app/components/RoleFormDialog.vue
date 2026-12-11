<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useCreateRoleMutation, useUpdateRoleMutation } from '../composables/useRoleMutations'
import type { RoleResponse } from '../types/roles'

const props = defineProps<{ modelValue: boolean; role: RoleResponse | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const schema = z.object({ role_name: z.string().trim().min(1) })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ role_name: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const create = useCreateRoleMutation()
const update = useUpdateRoleMutation()
const rules = [(value: string) => schema.shape.role_name.safeParse(value).success || 'Role name is required']

watch([() => props.modelValue, () => props.role?.id], ([open]) => {
  if (!open) return
  values.role_name = props.role?.role_name ?? ''
  fieldErrors.value = {}
  message.value = ''
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/** Validates and creates or updates a role while preserving server field errors. */
async function submit(): Promise<void> {
  if (create.isPending.value || update.isPending.value) return
  fieldErrors.value = {}
  message.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  try {
    const request = { role_name: values.role_name.trim() }
    if (props.role) await update.mutateAsync({ id: props.role.id, request })
    else await create.mutateAsync(request)
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (['FORBIDDEN', 'UNAUTHENTICATED', 'NOT_FOUND'].includes(error.kind)) return
      fieldErrors.value = error.fieldErrors ?? {}
      message.value = ['SERVER', 'NETWORK'].includes(error.kind) ? 'Unable to save. Please try again.' : error.message
    } else message.value = 'Unable to save. Please try again.'
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" aria-labelledby="role-form-title" :persistent="create.isPending.value || update.isPending.value" max-width="500" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title id="role-form-title" class="pa-6 pb-2">{{ role ? 'Edit Role' : 'New Role' }}</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">{{ message }}</v-alert>
        <v-form id="role-form" ref="form" @submit.prevent="submit">
          <v-text-field v-model="values.role_name" label="Role name" variant="outlined" :rules="rules" :error-messages="fieldErrors.role_name" />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="create.isPending.value || update.isPending.value" title="Cancel role form" aria-label="Cancel role form" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="role-form" color="primary" variant="flat" :loading="create.isPending.value || update.isPending.value" title="Save role" aria-label="Save role">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
