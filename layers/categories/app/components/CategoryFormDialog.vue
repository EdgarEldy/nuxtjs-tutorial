<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useCreateCategoryMutation, useUpdateCategoryMutation } from '../composables/useCategoryMutations'
import type { CategoryResponse } from '../types/categories'

/** A null category selects creation; an existing category selects editing. */
const props = defineProps<{ modelValue: boolean; category: CategoryResponse | null }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** Lets the parent show a message after this dialog closes on a missing category. */
  'not-found': []
}>()
const schema = z.object({ category_name: z.string().trim().min(2) })
type FormValues = z.infer<typeof schema>
const values = reactive<FormValues>({ category_name: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const create = useCreateCategoryMutation()
const update = useUpdateCategoryMutation()
const pending = computed(() => create.isPending.value || update.isPending.value)
const rules = [(value: string) => schema.shape.category_name.safeParse(value).success || 'Enter at least 2 characters']

watch([() => props.modelValue, () => props.category?.id], ([open]) => {
  if (!open) return
  values.category_name = props.category?.category_name ?? ''
  fieldErrors.value = {}
  message.value = ''
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/**
 * Validates the draft and submits it without closing on a server rejection.
 * @returns A promise that settles after validation and the request.
 */
async function submit(): Promise<void> {
  if (create.isPending.value || update.isPending.value) return
  fieldErrors.value = {}
  message.value = ''
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  try {
    const request = { category_name: values.category_name.trim() }
    if (props.category) await update.mutateAsync({ id: props.category.id, request })
    else await create.mutateAsync(request)
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (error.kind === 'FORBIDDEN' || error.kind === 'UNAUTHENTICATED') return
      if (error.kind === 'NOT_FOUND' && props.category) {
        emit('not-found')
        emit('update:modelValue', false)
        return
      }
      fieldErrors.value = error.fieldErrors ?? {}
      message.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to save. Please try again.'
        : error.message
    } else {
      message.value = 'Unable to save. Please try again.'
    }
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    aria-labelledby="category-form-title"
    :persistent="create.isPending.value || update.isPending.value"
    max-width="500"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title id="category-form-title" class="pa-6 pb-2">{{ category ? 'Edit Category' : 'New Category' }}</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">{{ message }}</v-alert>
        <v-form id="category-form" ref="form" @submit.prevent="submit">
          <v-text-field
            v-model="values.category_name"
            label="Name"
            placeholder="e.g. Electronics"
            variant="outlined"
            :disabled="pending"
            :rules="rules"
            :error-messages="fieldErrors.category_name"
            @update:model-value="fieldErrors = {}"
          />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="pending" title="Cancel category form" aria-label="Cancel category form" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="category-form" color="primary" variant="flat" :loading="pending" title="Save category" aria-label="Save category">
          {{ category ? 'Save changes' : 'Create' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
