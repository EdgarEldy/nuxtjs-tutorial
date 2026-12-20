<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { VForm } from 'vuetify/components'
import { z } from 'zod'
import LoadingSpinner from '../../../../app/components/ui/LoadingSpinner.vue'
import { AppError } from '../../../../app/types/api'
import type { CustomerResponse } from '../../../customers/app/types/customers'
import { useCart } from '../composables/useCart'
import { useOrder } from '../composables/useOrders'
import { useOrderFormOptions } from '../composables/useOrderFormOptions'
import {
  useAddCartItemMutation, useCheckoutMutation, useClearCartMutation,
  useRemoveCartItemMutation, useUpdateOrderMutation,
} from '../composables/useOrderMutations'
import type { OrderResponse } from '../types/orders'

/**
 * A null order opens the cart-and-checkout flow; an existing order opens the direct ADMIN edit flow.
 */
const props = defineProps<{ modelValue: boolean; order: OrderResponse | null }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** Lets the parent show a message after this dialog closes on a missing order. */
  'not-found': []
}>()
const schema = z.object({
  customer_id: z.number().int().positive(),
  product_id: z.number().int().positive(),
  quantity: z.number().int().positive(),
})
const values = reactive<{ customer_id: number | null; product_id: number | null; quantity: string }>({
  customer_id: null,
  product_id: null,
  quantity: '1',
})
const form = ref<VForm>()
const fieldErrors = ref<Record<string, string>>({})
const message = ref('')
const errorKind = ref<AppError['kind'] | null>(null)
const saved = ref<OrderResponse | null>(null)

const editing = computed(() => props.order !== null)
const { products, customers } = useOrderFormOptions(computed(() => props.modelValue), editing)
// The direct edit endpoint is independent of the cart, so the cart query stays disabled there.
const cart = useCart(computed(() => props.modelValue && !props.order))
const orderId = computed(() => props.modelValue && props.order ? props.order.id : null)
const { refetch } = useOrder(orderId)

const addToCart = useAddCartItemMutation()
const removeFromCart = useRemoveCartItemMutation()
const clearCart = useClearCartMutation()
const checkout = useCheckoutMutation()
const update = useUpdateOrderMutation()
const reloading = ref(false)
const pending = computed(() => reloading.value || addToCart.isPending.value || removeFromCart.isPending.value ||
  clearCart.isPending.value || checkout.isPending.value || update.isPending.value)

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const customerTitle = (customer: CustomerResponse): string => `${customer.first_name} ${customer.last_name}`
const selectRules = [(value: number | null) => z.number().int().positive().safeParse(value).success || 'Please select an option']
const quantityRules = [(value: string) => schema.shape.quantity.safeParse(Number(value)).success || 'Enter a positive whole number']

/**
 * Copies an order into the edit draft without touching the cart.
 * A missing customer or product association starts as an unselected field so an ADMIN can pick a replacement.
 * @param order - Existing order being edited, or null for a new draft.
 * @returns Nothing; the draft is replaced.
 */
function setDraft(order: OrderResponse | null): void {
  values.customer_id = order?.customer?.id ?? null
  values.product_id = order?.product?.id ?? null
  values.quantity = order ? String(order.quantity) : '1'
}

watch([() => props.modelValue, () => props.order?.id], ([open]) => {
  if (!open) return
  setDraft(props.order)
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  saved.value = null
  form.value?.resetValidation()
}, { immediate: true, flush: 'sync' })

/**
 * Converts a normalized failure into inline dialog feedback.
 * @param error - Error returned by a service operation.
 * @returns Nothing; the dialog remains open for correction or retry.
 */
function showError(error: unknown): void {
  if (error instanceof AppError) {
    if (error.kind === 'FORBIDDEN' || error.kind === 'UNAUTHENTICATED') return
    if (error.kind === 'NOT_FOUND' && props.order) {
      emit('not-found')
      emit('update:modelValue', false)
      return
    }
    fieldErrors.value = error.fieldErrors ?? {}
    errorKind.value = error.kind
    message.value = error.kind === 'SERVER' || error.kind === 'NETWORK'
      ? 'Unable to complete the request. Please try again.'
      : error.message
  } else {
    errorKind.value = 'SERVER'
    message.value = 'Unable to complete the request. Please try again.'
  }
}

/**
 * Adds the selected product to the cart, or directly replaces an edited order.
 * @returns A promise that settles after validation and the server request.
 */
async function submit(): Promise<void> {
  if (pending.value || saved.value) return
  fieldErrors.value = {}
  message.value = ''
  errorKind.value = null
  await nextTick()
  if (!(await form.value?.validate())?.valid) return
  const product = schema.shape.product_id.safeParse(values.product_id)
  const quantity = schema.shape.quantity.safeParse(Number(values.quantity))
  if (!product.success || !quantity.success) return
  try {
    if (props.order) {
      const request = schema.safeParse({ customer_id: values.customer_id, product_id: product.data, quantity: quantity.data })
      if (!request.success) return
      await update.mutateAsync({ id: props.order.id, request: request.data })
      emit('update:modelValue', false)
    } else {
      await addToCart.mutateAsync({ product_id: product.data, quantity: quantity.data })
    }
  } catch (error) {
    showError(error)
  }
}

/**
 * Checks out the loaded cart once, displaying the authoritative total returned by the order endpoint.
 * @returns A promise that settles after checkout.
 */
async function placeOrder(): Promise<void> {
  if (pending.value || props.order || saved.value || cart.isFetching.value || cart.isError.value || !cart.data.value?.items.length) return
  message.value = ''
  errorKind.value = null
  try {
    saved.value = await checkout.mutateAsync()
  } catch (error) {
    showError(error)
  }
}

/**
 * Removes one cart line, or every line when no identifier is given.
 * @param itemId - Cart item identifier, or null to clear the whole cart.
 * @returns A promise that settles after the mutation.
 */
async function removeCartItem(itemId: number | null): Promise<void> {
  if (pending.value || props.order || saved.value) return
  message.value = ''
  try {
    if (itemId === null) await clearCart.mutateAsync()
    else await removeFromCart.mutateAsync(itemId)
  } catch (error) {
    showError(error)
  }
}

/**
 * Replaces a conflicting draft with the latest order after a failed save.
 * @returns A promise that settles after the reload.
 */
async function reload(): Promise<void> {
  if (pending.value || !props.order) return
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
    aria-labelledby="order-form-title"
    :persistent="pending"
    max-width="560"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title id="order-form-title" class="pa-6 pb-2">{{ order ? 'Edit Order' : 'New Order' }}</v-card-title>
      <v-card-text>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">
          {{ message }}
          <v-btn v-if="errorKind === 'CONFLICT' && order" variant="text" :loading="reloading" title="Reload order" aria-label="Reload order" @click="reload">Reload</v-btn>
        </v-alert>
        <v-alert v-if="saved" type="success" variant="tonal" class="mb-4">
          Order {{ saved.order_number }} saved. Total: {{ money.format(saved.total_amount) }}
        </v-alert>
        <template v-else>
          <v-alert v-if="products.isError.value" type="error" variant="tonal" class="mb-4">
            Unable to load products.
            <v-btn variant="text" @click="products.refetch()">Retry</v-btn>
          </v-alert>
          <v-alert v-if="order && customers.isError.value" type="error" variant="tonal" class="mb-4">
            Unable to load customers.
            <v-btn variant="text" @click="customers.refetch()">Retry</v-btn>
          </v-alert>
          <v-form id="order-form" ref="form" @submit.prevent="submit">
            <v-select
              v-if="order"
              v-model="values.customer_id"
              label="Customer"
              variant="outlined"
              :items="customers.data.value ?? []"
              :item-title="customerTitle"
              item-value="id"
              :disabled="pending || customers.isFetching.value || customers.isError.value || !customers.data.value"
              :rules="selectRules"
              :error-messages="fieldErrors.customer_id"
            />
            <v-select
              v-model="values.product_id"
              label="Product"
              variant="outlined"
              :items="products.data.value ?? []"
              item-title="product_name"
              item-value="id"
              :disabled="pending || products.isFetching.value || products.isError.value || !products.data.value"
              :rules="selectRules"
              :error-messages="fieldErrors.product_id"
            />
            <v-text-field
              v-model="values.quantity"
              type="number"
              min="1"
              step="1"
              label="Quantity"
              variant="outlined"
              :disabled="pending"
              :rules="quantityRules"
              :error-messages="fieldErrors.quantity"
            />
          </v-form>
          <template v-if="!order">
            <LoadingSpinner v-if="cart.isPending.value" label="Loading cart" />
            <v-alert v-else-if="cart.isError.value" type="error" variant="tonal" class="mt-2">
              Unable to load the cart.
              <v-btn variant="text" @click="cart.refetch()">Retry</v-btn>
            </v-alert>
            <v-card v-else variant="tonal" color="primary" class="mt-4 pa-4">
              <div v-if="!cart.data.value?.items.length">Your cart is empty.</div>
              <div v-for="item in cart.data.value?.items ?? []" :key="item.id" class="d-flex align-center justify-space-between">
                <span>{{ item.product_name }} &times; {{ item.quantity }} &mdash; {{ money.format(item.subtotal) }}</span>
                <v-btn icon="mdi-delete-outline" variant="text" :disabled="pending" :title="`Remove ${item.product_name}`" :aria-label="`Remove ${item.product_name}`" @click="removeCartItem(item.id)" />
              </div>
              <div class="font-weight-bold mt-2">Estimated total: {{ money.format(cart.data.value?.total ?? 0) }}</div>
              <v-btn v-if="cart.data.value?.items.length" variant="text" :disabled="pending" @click="removeCartItem(null)">Clear cart</v-btn>
            </v-card>
          </template>
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="pending" title="Close order form" aria-label="Close order form" @click="emit('update:modelValue', false)">{{ saved ? 'Close' : 'Cancel' }}</v-btn>
        <template v-if="!saved">
          <v-btn v-if="!order" type="submit" form="order-form" color="primary" variant="flat" :loading="addToCart.isPending.value" title="Add to cart" aria-label="Add to cart">Add to cart</v-btn>
          <v-btn v-if="!order" color="primary" variant="flat" :disabled="pending || cart.isFetching.value || cart.isError.value || !cart.data.value?.items.length" :loading="checkout.isPending.value" title="Checkout" aria-label="Checkout" @click="placeOrder">Checkout</v-btn>
          <v-btn v-if="order" v-role="'ADMIN'" type="submit" form="order-form" color="primary" variant="flat" :loading="pending" title="Save order" aria-label="Save order">Save changes</v-btn>
        </template>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
