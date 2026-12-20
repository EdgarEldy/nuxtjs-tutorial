<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ConfirmDialog from '../../../../../app/components/ui/ConfirmDialog.vue'
import EmptyState from '../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../app/components/ui/LoadingSpinner.vue'
import PageHeader from '../../../../../app/components/ui/PageHeader.vue'
import OrderFormDialog from '../../components/OrderFormDialog.vue'
import OrderStatusDialog from '../../components/OrderStatusDialog.vue'
import { useDeleteOrderMutation } from '../../composables/useOrderMutations'
import { useOrders } from '../../composables/useOrders'
import type { OrderResponse, OrderStatus } from '../../types/orders'
import { orderDeletionError } from '../../utils/orderDeletionError'

// Every order screen is authenticated; viewing and checkout need no special role.
definePageMeta({ middleware: ['authenticated'] })

// Vuetify pages start at one; the contract uses zero-based pages.
const page = ref(1)
const size = ref(10)
const search = ref('')
const status = ref<OrderStatus | null>(null)

const params = computed(() => ({ page: page.value - 1, size: size.value }))
const { data, isPending, isFetching, isPlaceholderData, isError, refetch } = useOrders(params)

// The contract documents no server-side search or status filter: these controls affect only this loaded page.
const visibleOrders = computed(() => {
  const term = search.value.trim().toLowerCase()
  return (data.value?.content ?? []).filter(order =>
    (!status.value || order.status === status.value) &&
    (!term || `${order.order_number} ${order.customer?.first_name ?? ''} ${order.customer?.last_name ?? ''}`.toLowerCase().includes(term)))
})

const deletion = useDeleteOrderMutation()
const selected = ref<OrderResponse | null>(null)
const formOpen = ref(false)
const statusOpen = ref(false)
const deleteOpen = ref(false)
const pageMessage = ref('')
const deleteMessage = ref('')
const rowErrors = ref<Record<number, string>>({})
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const headers = [
  { title: 'Order #', key: 'order_number', sortable: false },
  { title: 'Customer', key: 'customer', sortable: false },
  { title: 'Items', key: 'items', sortable: false },
  { title: 'Total', key: 'total_amount', sortable: false },
  { title: 'Status', key: 'status', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]
let timer: ReturnType<typeof setTimeout> | undefined
watch([search, status], () => {
  clearTimeout(timer)
  timer = setTimeout(() => { page.value = 1 }, 150)
})
onBeforeUnmount(() => clearTimeout(timer))

/**
 * Opens a dialog for the selected order and clears stale feedback.
 * @param order - Existing order, or null when creating.
 * @param target - Dialog to show.
 * @returns Nothing; dialog state is updated.
 */
function open(order: OrderResponse | null, target: 'form' | 'status' | 'delete'): void {
  selected.value = order
  deleteMessage.value = ''
  pageMessage.value = ''
  if (target === 'form') formOpen.value = true
  else if (target === 'status') statusOpen.value = true
  else deleteOpen.value = true
}

/**
 * Keeps a missing edit or status change visible after closing its dialog and refreshes the list.
 * @returns Nothing; the list is refreshed asynchronously.
 */
function onOrderNotFound(): void {
  pageMessage.value = 'This order no longer exists.'
  void refetch()
}

/**
 * Deletes an order while retaining its row and confirmation on a rejection.
 * @returns A promise that settles after the deletion request.
 */
async function remove(): Promise<void> {
  const order = selected.value
  if (!order || deletion.isPending.value) return
  deleteMessage.value = ''
  try {
    await deletion.mutateAsync(order.id)
    deleteOpen.value = false
  } catch (error) {
    const normalized = orderDeletionError(error, 'Unable to delete the order. Please try again.')
    if (normalized) {
      deleteMessage.value = normalized
      rowErrors.value = { ...rowErrors.value, [order.id]: normalized }
    }
  }
}
</script>

<template>
  <div class="pa-6">
    <PageHeader title="Orders" subtitle="Review orders and check out the current cart" />
    <v-alert v-if="pageMessage" type="warning" variant="tonal" class="mb-4" closable @click:close="pageMessage = ''">{{ pageMessage }}</v-alert>
    <v-card rounded="lg" class="mb-4 pa-4">
      <div class="d-flex flex-wrap ga-3 align-center">
        <v-text-field v-model="search" label="Search this page" variant="outlined" density="compact" hide-details style="max-width: 260px" />
        <v-select v-model="status" label="Status on this page" variant="outlined" density="compact" hide-details clearable :items="['PENDING', 'CONFIRMED', 'CANCELLED']" style="max-width: 220px" />
      </div>
      <p class="text-caption text-medium-emphasis mt-2">Filters apply only to the orders already loaded on this page; the total below is the server's count.</p>
    </v-card>
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ data?.totalElements ?? 0 }} orders total</span>
      <v-btn color="primary" prepend-icon="mdi-plus" :disabled="isFetching" title="Create order" aria-label="Create order" @click="open(null, 'form')">
        New Order
      </v-btn>
    </div>
    <LoadingSpinner v-if="isPending" label="Loading orders" />
    <ErrorBanner v-else-if="isError" message="Unable to load orders." @retry="refetch()" />
    <EmptyState v-else-if="!isFetching && !data?.totalElements" title="No orders found" description="There are no orders to display." />
    <!-- Server pagination stays authoritative; the local search and status filters apply only to loaded rows. -->
    <v-data-table-server
      v-else
      v-model:page="page"
      v-model:items-per-page="size"
      :headers="headers"
      :items="isPlaceholderData ? [] : visibleOrders"
      :items-length="data?.totalElements ?? 0"
      :loading="isFetching"
      :items-per-page-options="[10, 25, 50, 100]"
      class="rounded-lg"
    >
      <template #[`item.order_number`]="{ item }">
        <NuxtLink :to="`/orders/${item.id}`" class="font-weight-bold text-primary">{{ item.order_number }}</NuxtLink>
        <v-alert v-if="rowErrors[item.id]" type="error" variant="tonal" density="compact" class="my-2">{{ rowErrors[item.id] }}</v-alert>
      </template>
      <template #[`item.customer`]="{ item }">{{ item.customer ? `${item.customer.first_name} ${item.customer.last_name}` : 'Customer unavailable' }}</template>
      <template #[`item.items`]="{ item }">{{ item.items.length }}</template>
      <template #[`item.total_amount`]="{ item }">{{ money.format(item.total_amount) }}</template>
      <template #[`item.status`]="{ item }">
        <v-chip size="small" variant="tonal" :color="item.status === 'CONFIRMED' ? 'success' : item.status === 'CANCELLED' ? 'error' : 'warning'">{{ item.status }}</v-chip>
      </template>
      <template #[`item.actions`]="{ item }">
        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn v-bind="menuProps" icon="mdi-dots-vertical" variant="text" :disabled="isFetching" :title="`Actions for ${item.order_number}`" :aria-label="`Actions for ${item.order_number}`" />
          </template>
          <v-list>
            <v-list-item title="View details" :to="`/orders/${item.id}`" />
            <v-list-item v-role="'ADMIN'" title="Edit" aria-label="Edit order" @click="open(item, 'form')" />
            <v-list-item v-role="'ADMIN'" title="Update status" aria-label="Update order status" @click="open(item, 'status')" />
            <v-list-item v-role="'ADMIN'" title="Delete" aria-label="Delete order" class="text-error" @click="open(item, 'delete')" />
          </v-list>
        </v-menu>
      </template>
      <template #no-data>No orders found.</template>
    </v-data-table-server>
    <OrderFormDialog v-model="formOpen" :order="selected" @not-found="onOrderNotFound" />
    <OrderStatusDialog v-model="statusOpen" :order="selected" @not-found="onOrderNotFound" />
    <ConfirmDialog v-model="deleteOpen" title="Delete order" message="Delete this order?" confirm-text="Delete" confirm-color="error" :loading="deletion.isPending.value" @confirm="remove">
      <p>Delete {{ selected?.order_number }}?</p>
      <v-alert v-if="deleteMessage" type="error" variant="tonal" class="mt-4">{{ deleteMessage }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
