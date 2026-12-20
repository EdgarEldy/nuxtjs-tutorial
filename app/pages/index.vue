<script setup lang="ts">
// definePageMeta is analyzed by Nuxt when it creates the file-based route.
definePageMeta({ layout: 'default', middleware: ['authenticated'] })

const ordersPath = '/orders'
const ordersAvailable = useRouter().hasRoute('orders')

interface DemoOrder {
  id: string
  customer: string
  date: string
  total: string
  status: 'Delivered' | 'Shipped' | 'Processing' | 'Cancelled'
}

const metrics = [
  { label: 'Total Revenue', value: '$84,320', note: '12.4% vs last month', icon: 'mdi-currency-usd', tone: 'success' },
  { label: 'Orders', value: '1,284', note: '8.1% vs last month', icon: 'mdi-cart-outline', tone: 'success' },
  { label: 'Customers', value: '3,409', note: '3.7% vs last month', icon: 'mdi-account-group-outline', tone: 'success' },
  { label: 'Products', value: '247', note: '2 inactive', icon: 'mdi-package-variant-closed', tone: 'warning' },
]
const orders: DemoOrder[] = [
  { id: '#1042', customer: 'Alice Martin', date: '26 Nov 2026', total: '$124.50', status: 'Delivered' },
  { id: '#1041', customer: 'Bob Chen', date: '25 Nov 2026', total: '$89.00', status: 'Shipped' },
  { id: '#1040', customer: 'Carol White', date: '25 Nov 2026', total: '$340.00', status: 'Processing' },
  { id: '#1039', customer: 'David Kim', date: '24 Nov 2026', total: '$57.20', status: 'Cancelled' },
  { id: '#1038', customer: 'Eva Brown', date: '23 Nov 2026', total: '$210.00', status: 'Delivered' },
]

/**
 * Selects a semantic color for each example order status.
 * @param status - The displayed example status.
 * @returns A Vuetify theme color.
 */
function statusColor(status: DemoOrder['status']): string {
  switch (status) {
    case 'Delivered': return 'success'
    case 'Shipped': return 'info'
    case 'Processing': return 'warning'
    case 'Cancelled': return 'error'
  }
}
</script>

<template>
  <div class="dashboard">
    <UiPageHeader title="Dashboard" subtitle="A quick look at your store" />
    <v-alert type="info" variant="tonal" class="mb-4">
      Demo data: the figures and orders below are examples, not live store data.
    </v-alert>
    <section class="metrics" aria-label="Store overview">
      <v-card v-for="metric in metrics" :key="metric.label" class="metric" rounded="lg" variant="flat">
        <div class="metric-top">
          <span>{{ metric.label }}</span>
          <v-avatar color="primary" variant="tonal" size="38"><v-icon :icon="metric.icon" size="20" /></v-avatar>
        </div>
        <div class="metric-value">{{ metric.value }}</div>
        <div class="metric-note" :class="`text-${metric.tone}`">{{ metric.note }}</div>
      </v-card>
    </section>
    <v-card rounded="lg" variant="flat">
      <div class="orders-heading">
        <div><h2>Recent Orders</h2><p>A quick look at the latest store activity</p></div>
        <NuxtLink v-if="ordersAvailable" :to="ordersPath">View all</NuxtLink>
      </div>
      <v-table>
        <thead><tr><th scope="col">Order #</th><th scope="col">Customer</th><th scope="col">Date</th><th scope="col">Total</th><th scope="col">Status</th></tr></thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>{{ order.id }}</td><td>{{ order.customer }}</td><td>{{ order.date }}</td><td>{{ order.total }}</td>
            <td><v-chip :color="statusColor(order.status)" size="small" variant="tonal">{{ order.status }}</v-chip></td>
          </tr>
        </tbody>
      </v-table>
    </v-card>
  </div>
</template>

<style scoped>
.dashboard { width: 100%; max-width: 1440px; margin: auto; }
.metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.1rem; margin-bottom: 1.5rem; }
.metric { padding: 1.25rem; border: 1px solid rgba(var(--v-theme-on-surface), 0.07); }
.metric-top { display: flex; align-items: center; justify-content: space-between; color: rgba(var(--v-theme-on-surface), 0.65); }
.metric-value { margin-top: 1rem; font-size: 1.8rem; font-weight: 700; }
.metric-note { margin-top: 0.45rem; font-size: 0.78rem; }
.orders-heading { display: flex; justify-content: space-between; gap: 1rem; padding: 1.3rem 1.5rem; }
.orders-heading p { color: rgba(var(--v-theme-on-surface), 0.6); font-size: 0.8rem; }
@media (max-width: 1100px) { .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 520px) { .metrics { grid-template-columns: 1fr; } .orders-heading { flex-direction: column; } }
</style>
