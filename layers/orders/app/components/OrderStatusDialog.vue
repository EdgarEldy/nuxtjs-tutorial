<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import { AppError } from '../../../../app/types/api'
import { useOrder } from '../composables/useOrders'
import { useUpdateOrderStatusMutation } from '../composables/useOrderMutations'
import type { OrderResponse, OrderStatus } from '../types/orders'

/** Controlled visibility and the order whose status is being changed. */
const props = defineProps<{ modelValue: boolean; order: OrderResponse | null }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** Lets the parent show a message after this dialog closes on a missing order. */
  'not-found': []
}>()
const schema = z.object({ status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED']) })
const status = ref<OrderStatus>('PENDING')
const form = ref<VForm>()
const update = useUpdateOrderStatusMutation()
const orderId = computed(() => props.modelValue && props.order ? props.order.id : null)
const { refetch } = useOrder(orderId)
const reloading = ref(false)
const pending = computed(() => reloading.value || update.isPending.value)
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const errorKind = ref<AppError['kind'] | null>(null)
const statusRules = [(value: OrderStatus) => schema.shape.status.safeParse(value).success || 'Status is required']

watch([() => props.modelValue, () => props.order?.id], ([open]) => {
  if (!open) return
  status.value = props.order?.status ?? 'PENDING'
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/**
 * Submits only a documented status and keeps a rejected change visible.
 * @returns A promise that settles after validation and the status mutation.
 */
async function submit(): Promise<void> {
  if (pending.value || !props.order) return
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  if (!(await form.value?.validate())?.valid) return
  const parsed = schema.safeParse({ status: status.value })
  if (!parsed.success) return
  try {
    await update.mutateAsync({ id: props.order.id, request: parsed.data })
    emit('update:modelValue', false)
  } catch (error) {
    if (error instanceof AppError) {
      if (error.kind === 'FORBIDDEN' || error.kind === 'UNAUTHENTICATED') return
      if (error.kind === 'NOT_FOUND') {
        emit('not-found')
        emit('update:modelValue', false)
        return
      }
      fieldErrors.value = error.fieldErrors ?? {}
      errorKind.value = error.kind
      message.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
        ? 'Unable to update the status. Please try again.'
        : error.message
    } else {
      errorKind.value = 'SERVER'
      message.value = 'Unable to update the status. Please try again.'
    }
  }
}

/**
 * Reloads the order after a conflict and replaces the stale status selection.
 * @returns A promise that settles after reloading the order.
 */
async function reload(): Promise<void> {
  if (pending.value || !props.order) return
  reloading.value = true
  try {
    const result = await refetch()
    if (result.isSuccess && result.data) {
      status.value = result.data.status
      fieldErrors.value = {}
      message.value = ''
      errorKind.value = null
    } else if (result.error instanceof AppError && result.error.kind === 'NOT_FOUND') {
      emit('not-found')
      emit('update:modelValue', false)
    } else {
      message.value = 'Unable to reload the order. Please try again.'
    }
  } finally {
    reloading.value = false
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    aria-labelledby="order-status-title"
    :persistent="pending"
    max-width="480"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title id="order-status-title" class="pa-6 pb-2">Update Status</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">
          {{ message }}
          <v-btn v-if="errorKind === 'CONFLICT'" variant="text" :loading="reloading" title="Reload order" aria-label="Reload order" @click="reload">Reload</v-btn>
        </v-alert>
        <v-form id="order-status-form" ref="form" @submit.prevent="submit">
          <v-select
            v-model="status"
            label="Status"
            variant="outlined"
            :items="schema.shape.status.options"
            :disabled="pending"
            :rules="statusRules"
            :error-messages="fieldErrors.status"
          />
        </v-form>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="pending" title="Cancel status change" aria-label="Cancel status change" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn v-role="'ADMIN'" type="submit" form="order-status-form" color="primary" variant="flat" :loading="pending" title="Save status" aria-label="Save status">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
