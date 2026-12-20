<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import EmptyState from '../../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../../app/components/ui/LoadingSpinner.vue'
import { AppError } from '../../../../../../app/types/api'
import { useCustomer, useCustomerOrders } from '../../../composables/useCustomers'

definePageMeta({ middleware: ['authenticated'] })

const route = useRoute()
const id = computed(() => {
  const raw = route.params.id
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) ? value : null
})
const page = ref(1)
const size = ref(10)
watch(id, () => { page.value = 1 })
const params = computed(() => ({ page: page.value - 1, size: size.value }))
const customer = useCustomer(id)
const orders = useCustomerOrders(id, params)
const notFound = computed(() => id.value === null
  || (customer.error.value instanceof AppError && customer.error.value.kind === 'NOT_FOUND')
  || (orders.error.value instanceof AppError && orders.error.value.kind === 'NOT_FOUND'))
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const headers = [
  { title: 'Order #', key: 'order_number', sortable: false },
  { title: 'Items', key: 'items', sortable: false },
  { title: 'Total', key: 'total_amount', sortable: false },
  { title: 'Status', key: 'status', sortable: false },
]
</script>

<template>
  <div class="pa-6">
    <NuxtLink to="/customers" class="back-link">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4">Customers</v-btn>
    </NuxtLink>
    <EmptyState v-if="notFound" title="Customer not found" description="This customer no longer exists." />
    <ErrorBanner v-else-if="customer.isError.value || orders.isError.value" message="Unable to load customer orders." @retry="customer.refetch(); orders.refetch()" />
    <LoadingSpinner v-else-if="customer.isPending.value || orders.isPending.value" label="Loading customer orders" />
    <template v-else-if="customer.data.value">
      <v-card rounded="lg" class="mb-6">
        <v-card-title class="pa-6 pb-2">{{ customer.data.value.first_name }} {{ customer.data.value.last_name }}</v-card-title>
        <v-card-text>{{ customer.data.value.email }} &middot; {{ customer.data.value.telephone }}</v-card-text>
      </v-card>
      <h2 class="text-h6 mb-4">Order history</h2>
      <EmptyState v-if="!orders.isFetching.value && !orders.data.value?.totalElements" title="No orders found" description="This customer has no orders." />
      <v-data-table-server
        v-else
        v-model:page="page"
        v-model:items-per-page="size"
        :headers="headers"
        :items="orders.isPlaceholderData.value ? [] : orders.data.value?.content ?? []"
        :items-length="orders.data.value?.totalElements ?? 0"
        :loading="orders.isFetching.value"
        :items-per-page-options="[10, 25, 50, 100]"
        class="rounded-lg"
      >
        <template #[`item.items`]="{ item }">{{ item.items.length }}</template>
        <template #[`item.total_amount`]="{ item }">{{ money.format(item.total_amount) }}</template>
        <template #[`item.status`]="{ item }"><v-chip size="small" color="primary">{{ item.status }}</v-chip></template>
        <template #no-data>No orders found.</template>
      </v-data-table-server>
    </template>
  </div>
</template>

<style scoped>
.back-link { text-decoration: none; }
</style>
