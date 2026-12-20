<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useCreateCustomerMutation, useUpdateCustomerMutation } from '../composables/useCustomerMutations'
import { useCustomer } from '../composables/useCustomers'
import type { CustomerResponse } from '../types/customers'

/** A null customer selects creation; an existing customer selects editing. */
const props = defineProps<{ modelValue: boolean; customer: CustomerResponse | null }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** Lets the parent show a message after this dialog closes on a missing customer. */
  'not-found': []
}>()
const schema = z.object({
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().min(1),
  telephone: z.string().trim().regex(/^\+?[0-9()\-\s]{7,20}$/),
  email: z.string().trim().email(),
  address: z.string().trim().min(1),
})
const values = reactive({ first_name: '', last_name: '', telephone: '', email: '', address: '' })
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const errorKind = ref<AppError['kind'] | null>(null)
const create = useCreateCustomerMutation()
const update = useUpdateCustomerMutation()
// Enabling the detail query only while this dialog edits an existing customer keeps the reload action scoped.
const customerId = computed(() => props.modelValue && props.customer ? props.customer.id : null)
const { refetch } = useCustomer(customerId)
const reloading = ref(false)
const pending = computed(() => reloading.value || create.isPending.value || update.isPending.value)
const firstNameRules = [(value: string) => schema.shape.first_name.safeParse(value).success || 'First name is required']
const lastNameRules = [(value: string) => schema.shape.last_name.safeParse(value).success || 'Last name is required']
const telephoneRules = [(value: string) => schema.shape.telephone.safeParse(value).success || 'Enter a valid telephone number']
const emailRules = [(value: string) => schema.shape.email.safeParse(value).success || 'Enter a valid email address']
const addressRules = [(value: string) => schema.shape.address.safeParse(value).success || 'Address is required']

/**
 * Copies the latest customer into the editable draft.
 * @param customer - Customer being edited, or null when creating.
 * @returns Nothing; the draft is replaced.
 */
function setDraft(customer: CustomerResponse | null): void {
  values.first_name = customer?.first_name ?? ''
  values.last_name = customer?.last_name ?? ''
  values.telephone = customer?.telephone ?? ''
  values.email = customer?.email ?? ''
  values.address = customer?.address ?? ''
}

watch([() => props.modelValue, () => props.customer?.id], ([open]) => {
  if (!open) return
  setDraft(props.customer)
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/**
 * Validates the draft and submits it without closing on a server rejection, such as a duplicate email.
 * @returns A promise that settles after validation and the request.
 */
async function submit(): Promise<void> {
  if (pending.value) return
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  const parsed = schema.safeParse(values)
  if (!parsed.success) {
    message.value = 'Please check the customer fields.'
    return
  }
  try {
    if (props.customer) await update.mutateAsync({ id: props.customer.id, request: parsed.data })
    else await create.mutateAsync(parsed.data)
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (error.kind === 'FORBIDDEN' || error.kind === 'UNAUTHENTICATED') return
      if (error.kind === 'NOT_FOUND' && props.customer) {
        emit('not-found')
        emit('update:modelValue', false)
        return
      }
      // A duplicate email returns a 422; the dialog stays open so the email can be corrected.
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
 * Replaces a conflicting draft with the latest customer after a failed save.
 * @returns A promise that settles after the reload.
 */
async function reload(): Promise<void> {
  if (pending.value || customerId.value === null) return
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
      message.value = 'Unable to reload the customer. Please try again.'
    }
  } finally {
    reloading.value = false
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    aria-labelledby="customer-form-title"
    :persistent="pending"
    max-width="500"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title id="customer-form-title" class="pa-6 pb-2">{{ customer ? 'Edit Customer' : 'New Customer' }}</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">
          {{ message }}
          <v-btn v-if="errorKind === 'CONFLICT'" variant="text" :loading="reloading" title="Reload customer" aria-label="Reload customer" @click="reload">
            Reload
          </v-btn>
        </v-alert>
        <v-form id="customer-form" ref="form" @submit.prevent="submit">
          <v-text-field v-model="values.first_name" label="First name" variant="outlined" :disabled="pending" :rules="firstNameRules" :error-messages="fieldErrors.first_name" />
          <v-text-field v-model="values.last_name" label="Last name" variant="outlined" :disabled="pending" :rules="lastNameRules" :error-messages="fieldErrors.last_name" />
          <v-text-field v-model="values.email" label="Email" type="email" variant="outlined" :disabled="pending" :rules="emailRules" :error-messages="fieldErrors.email" />
          <v-text-field v-model="values.telephone" label="Phone" type="tel" variant="outlined" :disabled="pending" :rules="telephoneRules" :error-messages="fieldErrors.telephone" />
          <v-text-field v-model="values.address" label="Address" variant="outlined" :disabled="pending" :rules="addressRules" :error-messages="fieldErrors.address" />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="pending" title="Cancel customer form" aria-label="Cancel customer form" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn type="submit" form="customer-form" color="primary" variant="flat" :loading="pending" title="Save customer" aria-label="Save customer">
          {{ customer ? 'Save changes' : 'Create' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
