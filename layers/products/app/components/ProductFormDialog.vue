<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useCategoryOptions } from '../composables/useCategoryOptions'
import { useCreateProductMutation, useUpdateProductMutation } from '../composables/useProductMutations'
import { useProduct } from '../composables/useProducts'
import type { ProductResponse } from '../types/products'

/** A null product selects creation; an existing product selects editing. */
const props = defineProps<{ modelValue: boolean; product: ProductResponse | null }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** Lets the parent show a message after this dialog closes on a missing product. */
  'not-found': []
}>()
const schema = z.object({
  product_name: z.string().trim().min(1),
  category_id: z.number().int().positive(),
  unit_price: z.number().positive(),
  description: z.string(),
})
const values = reactive({
  product_name: '',
  category_id: null as number | null,
  unit_price: '',
  description: '',
})
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const errorKind = ref<AppError['kind'] | null>(null)
const categories = useCategoryOptions()
const create = useCreateProductMutation()
const update = useUpdateProductMutation()
// Enabling the detail query only while this dialog edits an existing product keeps the reload action scoped.
const productId = computed(() => props.modelValue && props.product ? props.product.id : null)
const { refetch } = useProduct(productId)
const reloading = ref(false)
const pending = computed(() => reloading.value || create.isPending.value || update.isPending.value)
const nameRules = [(value: string) => schema.shape.product_name.safeParse(value).success || 'Name is required']
const categoryRules = [(value: number | null) => schema.shape.category_id.safeParse(value).success || 'Category is required']
const priceRules = [(value: string) => schema.shape.unit_price.safeParse(Number(value)).success || 'Price must be greater than zero']

/**
 * Copies the latest product into the editable draft.
 * @param product - Product being edited, or null when creating.
 * @returns Nothing; the draft is replaced.
 */
function setDraft(product: ProductResponse | null): void {
  values.product_name = product?.product_name ?? ''
  values.category_id = product?.category_id ?? null
  values.unit_price = product ? String(product.unit_price) : ''
  values.description = product?.description ?? ''
}

watch([() => props.modelValue, () => props.product?.id], ([open]) => {
  if (!open) return
  setDraft(props.product)
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/**
 * Validates the draft and submits it without closing on a server rejection.
 * @returns A promise that settles after validation and the request.
 */
async function submit(): Promise<void> {
  if (pending.value) return
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  const parsed = schema.safeParse({ ...values, unit_price: Number(values.unit_price) })
  if (!parsed.success) {
    message.value = 'Please check the product fields.'
    return
  }
  try {
    const request = { ...parsed.data, description: parsed.data.description.trim() }
    if (props.product) await update.mutateAsync({ id: props.product.id, request })
    else await create.mutateAsync(request)
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (error.kind === 'FORBIDDEN' || error.kind === 'UNAUTHENTICATED') return
      if (error.kind === 'NOT_FOUND') {
        if (props.product) {
          // Editing a product that disappeared; the list refreshes once this dialog closes.
          emit('not-found')
          emit('update:modelValue', false)
          return
        }
        // Creating against a category that disappeared; keep the dialog open to pick another one.
        fieldErrors.value = error.fieldErrors ?? {}
        errorKind.value = error.kind
        message.value = 'This category no longer exists. Please choose another category.'
        void categories.refetch()
        return
      }
      // A 409 means another admin changed the product first; offer a reload instead of closing.
      fieldErrors.value = error.fieldErrors ?? {}
      errorKind.value = error.kind
      message.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to save. Please try again.'
        : error.message
    } else {
      errorKind.value = 'SERVER'
      message.value = 'Unable to save. Please try again.'
    }
  }
}

/**
 * Replaces a conflicting draft with the latest product after a 409.
 * @returns A promise that settles after the reload.
 */
async function reload(): Promise<void> {
  if (pending.value || productId.value === null) return
  reloading.value = true
  try {
    const result = await refetch()
    if (result.isSuccess && result.data) {
      setDraft(result.data)
      fieldErrors.value = {}
      message.value = ''
      errorKind.value = null
      form.value?.resetValidation()
    } else if (result.error instanceof AppError && result.error.kind === 'NOT_FOUND') {
      emit('not-found')
      emit('update:modelValue', false)
    } else {
      message.value = 'Unable to reload the product. Please try again.'
    }
  } finally {
    reloading.value = false
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    aria-labelledby="product-form-title"
    :persistent="pending"
    max-width="500"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title id="product-form-title" class="pa-6 pb-2">{{ product ? 'Edit Product' : 'New Product' }}</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">
          {{ message }}
          <v-btn v-if="errorKind === 'CONFLICT'" variant="text" :loading="reloading" title="Reload product" aria-label="Reload product" @click="reload">
            Reload
          </v-btn>
        </v-alert>
        <v-alert v-if="categories.isError.value" type="error" variant="tonal" class="mb-4">
          Unable to load categories.
          <v-btn variant="text" @click="categories.refetch()">Retry</v-btn>
        </v-alert>
        <v-form id="product-form" ref="form" @submit.prevent="submit">
          <v-text-field
            v-model="values.product_name"
            label="Name"
            variant="outlined"
            :disabled="pending"
            :rules="nameRules"
            :error-messages="fieldErrors.product_name"
            @update:model-value="fieldErrors = {}"
          />
          <v-select
            v-model="values.category_id"
            label="Category"
            variant="outlined"
            :disabled="pending || categories.isPending.value || categories.isError.value"
            :items="categories.data.value?.content ?? []"
            item-title="category_name"
            item-value="id"
            :rules="categoryRules"
            :error-messages="fieldErrors.category_id"
          />
          <v-text-field
            v-model="values.unit_price"
            type="number"
            min="0"
            step="0.01"
            label="Price ($)"
            variant="outlined"
            :disabled="pending"
            :rules="priceRules"
            :error-messages="fieldErrors.unit_price"
          />
          <v-textarea v-model="values.description" label="Description" variant="outlined" :disabled="pending" :error-messages="fieldErrors.description" />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="pending" title="Cancel product form" aria-label="Cancel product form" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="product-form" color="primary" variant="flat" :loading="pending" title="Save product" aria-label="Save product">
          {{ product ? 'Save changes' : 'Create' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
