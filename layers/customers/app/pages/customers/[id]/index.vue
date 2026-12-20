<script setup lang="ts">
import { computed } from 'vue'
import EmptyState from '../../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../../app/components/ui/LoadingSpinner.vue'
import { AppError } from '../../../../../../app/types/api'
import { useCustomer } from '../../../composables/useCustomers'

definePageMeta({ middleware: ['authenticated'] })

// A computed route identifier updates the query when Nuxt reuses this page.
const route = useRoute()
const id = computed(() => {
  const raw = route.params.id
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) ? value : null
})
const { data, error, isPending, isError, refetch } = useCustomer(id)
const notFound = computed(() => id.value === null || (error.value instanceof AppError && error.value.kind === 'NOT_FOUND'))
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
// One row per order: a product ordered twice shows two distinct rows, keyed by their own order_id.
const headers = [
  { title: 'Order', key: 'order_id', sortable: false },
  { title: 'Product', key: 'product_name', sortable: false },
  { title: 'Price', key: 'unit_price', sortable: false },
  { title: 'Quantity', key: 'quantity', sortable: false },
  { title: 'Total', key: 'total', sortable: false },
]
</script>

<template>
  <div class="pa-6">
    <NuxtLink to="/customers" class="back-link">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4">Customers</v-btn>
    </NuxtLink>
    <EmptyState v-if="notFound" title="Customer not found" description="This customer no longer exists." />
    <LoadingSpinner v-else-if="isPending" label="Loading customer" />
    <ErrorBanner v-else-if="isError" message="Unable to load the customer." @retry="refetch()" />
    <template v-else-if="data">
      <v-card rounded="lg" class="mb-6">
        <v-card-title class="pa-6 pb-2">{{ data.first_name }} {{ data.last_name }}</v-card-title>
        <v-card-text>
          <div>{{ data.email }}</div>
          <div>{{ data.telephone }}</div>
          <div>{{ data.address }}</div>
          <div class="text-h6 mt-3">Total: {{ money.format(data.total) }}</div>
          <v-btn class="mt-4" color="primary" variant="outlined" :to="`/customers/${data.id}/orders`">View orders</v-btn>
        </v-card-text>
      </v-card>
      <h2 class="text-h6 mb-4">Ordered products</h2>
      <EmptyState v-if="data.products.length === 0" title="No ordered products" description="This customer has not ordered any products." />
      <!-- Detail products are already embedded in one response, so this table needs no further request. -->
      <v-data-table v-else :headers="headers" :items="data.products" item-value="order_id" class="rounded-lg">
        <template #[`item.unit_price`]="{ item }">{{ money.format(item.unit_price) }}</template>
        <template #[`item.total`]="{ item }">{{ money.format(item.total) }}</template>
      </v-data-table>
    </template>
  </div>
</template>

<style scoped>
.back-link { text-decoration: none; }
</style>
