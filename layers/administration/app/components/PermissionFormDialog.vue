<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useCreatePermissionMutation } from '../composables/usePermissionMutations'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const schema = z.object({ resource: z.string().trim().min(1), action: z.string().trim().min(1) })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ resource: '', action: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const mutation = useCreatePermissionMutation()
const rules = {
  resource: [(value: string) => schema.shape.resource.safeParse(value).success || 'Resource is required'],
  action: [(value: string) => schema.shape.action.safeParse(value).success || 'Action is required'],
}

watch(() => props.modelValue, open => {
  if (!open) return
  values.resource = ''
  values.action = ''
  fieldErrors.value = {}
  message.value = ''
  form.value?.resetValidation()
})

/** Validates and creates a permission while keeping the dialog open on backend errors. */
async function submit(): Promise<void> {
  if (mutation.isPending.value) return
  fieldErrors.value = {}
  message.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  try {
    await mutation.mutateAsync({ resource: values.resource.trim(), action: values.action.trim() })
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.kind)) return
      fieldErrors.value = error.fieldErrors ?? {}
      message.value = ['SERVER', 'NETWORK'].includes(error.kind) ? 'Unable to save. Please try again.' : error.message
    } else message.value = 'Unable to save. Please try again.'
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" aria-labelledby="permission-form-title" :persistent="mutation.isPending.value" max-width="500" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title id="permission-form-title" class="pa-6 pb-2">New Permission</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">{{ message }}</v-alert>
        <v-form id="permission-form" ref="form" @submit.prevent="submit">
          <v-text-field v-model="values.resource" label="Resource" variant="outlined" :rules="rules.resource" :error-messages="fieldErrors.resource" />
          <v-text-field v-model="values.action" label="Action" variant="outlined" :rules="rules.action" :error-messages="fieldErrors.action" />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="mutation.isPending.value" title="Cancel permission form" aria-label="Cancel permission form" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="permission-form" color="primary" variant="flat" :loading="mutation.isPending.value" title="Save permission" aria-label="Save permission">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
