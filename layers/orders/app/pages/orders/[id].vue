<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import EmptyState from '../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../app/components/ui/LoadingSpinner.vue'
import { AppError } from '../../../../../app/types/api'
import OrderStatusDialog from '../../components/OrderStatusDialog.vue'
import { useOrder } from '../../composables/useOrders'

// Every order screen is authenticated; viewing an order needs no special role.
definePageMeta({ middleware: ['authenticated'] })

// A computed route identifier updates the query when Nuxt reuses this page.
const route = useRoute()
const id = computed(() => {
  const raw = route.params.id
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) ? value : null
})
const { data, error, isPending, isFetching, isError, refetch } = useOrder(id)
const notFound = computed(() => id.value === null || (error.value instanceof AppError && error.value.kind === 'NOT_FOUND'))
const statusOpen = ref(false)
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const statusColor = (status: string): string => (status === 'CONFIRMED' ? 'success' : status === 'CANCELLED' ? 'error' : 'warning')
watch(id, () => { statusOpen.value = false })
</script>

<template>
  <div class="pa-6">
    <NuxtLink to="/orders" class="back-link">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4">Orders</v-btn>
    </NuxtLink>
    <EmptyState v-if="notFound" title="Order not found" description="This order does not exist." />
    <LoadingSpinner v-else-if="isPending" label="Loading order" />
    <ErrorBanner v-else-if="isError" message="Unable to load this order." @retry="refetch()" />
    <template v-else-if="data">
      <div class="d-flex align-center ga-3 mb-5">
        <h2 class="text-h6 font-weight-bold">Order {{ data.order_number }}</h2>
        <v-chip size="small" variant="tonal" :color="statusColor(data.status)">{{ data.status }}</v-chip>
      </div>
      <v-row class="mb-1">
        <v-col cols="12" md="6">
          <v-card rounded="lg" height="100%">
            <v-card-title class="d-flex align-center justify-space-between">
              Customer
              <v-btn v-if="data.customer" variant="outlined" size="small" :to="`/customers/${data.customer.id}`">View customer</v-btn>
            </v-card-title>
            <v-card-text v-if="data.customer">
              <div class="font-weight-bold">{{ data.customer.first_name }} {{ data.customer.last_name }}</div>
              <div>{{ data.customer.email }}</div>
              <div>{{ data.customer.telephone }}</div>
              <div>{{ data.customer.address }}</div>
            </v-card-text>
            <v-card-text v-else>Customer unavailable.</v-card-text>
          </v-card>
        </v-col>
        <v-col cols="12" md="6">
          <v-card rounded="lg" height="100%">
            <v-card-title>Order Summary</v-card-title>
            <v-card-text>
              <div class="d-flex justify-space-between mb-2"><span>Order number</span><strong>{{ data.order_number }}</strong></div>
              <div class="d-flex justify-space-between mb-2"><span>Status</span><v-chip size="small" variant="tonal" :color="statusColor(data.status)">{{ data.status }}</v-chip></div>
              <v-divider class="my-3" />
              <div class="d-flex justify-space-between font-weight-bold"><span>Total amount</span><span class="text-primary">{{ money.format(data.total_amount) }}</span></div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
      <v-card rounded="lg">
        <v-card-title class="d-flex align-center justify-space-between">
          Order Items
          <v-btn v-role="'ADMIN'" variant="outlined" size="small" :disabled="isFetching" title="Update order status" aria-label="Update order status" @click="statusOpen = true">Update Status</v-btn>
        </v-card-title>
        <EmptyState v-if="data.items.length === 0" title="No items found" description="This order has no items." />
        <v-table v-else>
          <thead>
            <tr><th>Product</th><th>Unit price</th><th>Qty</th><th class="text-right">Subtotal</th></tr>
          </thead>
          <tbody>
            <tr v-for="item in data.items" :key="item.id">
              <td>{{ item.product_name }}</td>
              <td>{{ money.format(item.unit_price) }}</td>
              <td>{{ item.quantity }}</td>
              <td class="text-right">{{ money.format(item.subtotal) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr><td colspan="3" class="text-right font-weight-bold">Total amount</td><td class="text-right font-weight-bold text-primary">{{ money.format(data.total_amount) }}</td></tr>
          </tfoot>
        </v-table>
      </v-card>
      <OrderStatusDialog v-model="statusOpen" :order="data" @not-found="refetch()" />
    </template>
  </div>
</template>

<style scoped>
.back-link { text-decoration: none; }
</style>
