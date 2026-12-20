<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ConfirmDialog from '../../../../../app/components/ui/ConfirmDialog.vue'
import EmptyState from '../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../app/components/ui/LoadingSpinner.vue'
import PageHeader from '../../../../../app/components/ui/PageHeader.vue'
import CustomerFormDialog from '../../components/CustomerFormDialog.vue'
import { useDeleteCustomerMutation } from '../../composables/useCustomerMutations'
import { useCustomers } from '../../composables/useCustomers'
import type { CustomerResponse } from '../../types/customers'
import { customerDeletionError } from '../../utils/customerDeletionError'

// Every customer screen is authenticated; there is no public read for this layer.
definePageMeta({ middleware: ['authenticated'] })

// Vuetify pages start at one; the contract uses zero-based pages.
const page = ref(1)
const size = ref(10)
const search = ref('')
const debouncedSearch = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

watch(search, (value) => {
  clearTimeout(timer)
  page.value = 1
  timer = setTimeout(() => {
    page.value = 1
    debouncedSearch.value = value.trim()
  }, 300)
})
onBeforeUnmount(() => clearTimeout(timer))

const params = computed(() => ({ page: page.value - 1, size: size.value, search: debouncedSearch.value }))
const { data, isPending, isFetching, isPlaceholderData, isError, refetch } = useCustomers(params)

const deletion = useDeleteCustomerMutation()
const selected = ref<CustomerResponse | null>(null)
const formOpen = ref(false)
const deleteOpen = ref(false)
const pageMessage = ref('')
const deleteMessage = ref('')
const rowErrors = ref<Record<number, string>>({})
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const headers = [
  { title: 'Name', key: 'name', sortable: false },
  { title: 'Email', key: 'email', sortable: false },
  { title: 'Phone', key: 'telephone', sortable: false },
  { title: 'Spent', key: 'total', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

/**
 * Opens an administrative dialog for the selected customer and clears stale feedback.
 * @param customer - Existing customer, or null when creating.
 * @param target - Dialog to show.
 * @returns Nothing; dialog state is updated.
 */
function open(customer: CustomerResponse | null, target: 'form' | 'delete'): void {
  selected.value = customer
  deleteMessage.value = ''
  pageMessage.value = ''
  if (target === 'form') formOpen.value = true
  else deleteOpen.value = true
}

/**
 * Keeps a missing edit visible after closing the dialog and refreshes the list.
 * @returns Nothing; the list is refreshed asynchronously.
 */
function onCustomerNotFound(): void {
  pageMessage.value = 'This customer no longer exists.'
  void refetch()
}

/**
 * Deletes a customer while retaining its row and confirmation on a rejection.
 * @returns A promise that settles after the deletion request.
 */
async function remove(): Promise<void> {
  const customer = selected.value
  if (!customer || deletion.isPending.value) return
  deleteMessage.value = ''
  try {
    await deletion.mutateAsync(customer.id)
    deleteOpen.value = false
  } catch (error) {
    const normalized = customerDeletionError(error, 'Unable to delete the customer. Please try again.')
    if (normalized) {
      deleteMessage.value = normalized
      rowErrors.value = { ...rowErrors.value, [customer.id]: normalized }
    }
  }
}
</script>

<template>
  <div class="pa-6">
    <PageHeader title="Customers" subtitle="Search and manage customer accounts" />
    <v-alert v-if="pageMessage" type="warning" variant="tonal" class="mb-4" closable @click:close="pageMessage = ''">{{ pageMessage }}</v-alert>
    <v-card rounded="lg" class="mb-4 pa-4">
      <v-text-field v-model="search" label="Search customers by name" variant="outlined" density="compact" hide-details />
    </v-card>
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ data?.totalElements ?? 0 }} customers total</span>
      <v-btn v-role="'ADMIN'" color="primary" prepend-icon="mdi-plus" :disabled="isFetching" title="Create customer" aria-label="Create customer" @click="open(null, 'form')">
        New Customer
      </v-btn>
    </div>
    <LoadingSpinner v-if="isPending" label="Loading customers" />
    <ErrorBanner v-else-if="isError" message="Unable to load customers." @retry="refetch()" />
    <EmptyState v-else-if="!isFetching && !data?.totalElements" title="No customers found" description="There are no customers to display." />
    <!-- Server pagination is not applied a second time to the returned page. -->
    <v-data-table-server
      v-else
      v-model:page="page"
      v-model:items-per-page="size"
      :headers="headers"
      :items="isPlaceholderData ? [] : data?.content ?? []"
      :items-length="data?.totalElements ?? 0"
      :loading="isFetching"
      :items-per-page-options="[10, 25, 50, 100]"
      class="rounded-lg"
    >
      <template #[`item.name`]="{ item }">
        <NuxtLink :to="`/customers/${item.id}`" class="font-weight-bold text-primary">{{ item.first_name }} {{ item.last_name }}</NuxtLink>
        <v-alert v-if="rowErrors[item.id]" type="error" variant="tonal" density="compact" class="my-2">{{ rowErrors[item.id] }}</v-alert>
      </template>
      <template #[`item.total`]="{ item }">{{ money.format(item.total) }}</template>
      <template #[`item.actions`]="{ item }">
        <span v-role="'ADMIN'">
          <v-menu>
            <template #activator="{ props }">
              <v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" :disabled="isFetching" :title="`Actions for ${item.first_name} ${item.last_name}`" :aria-label="`Actions for ${item.first_name} ${item.last_name}`" />
            </template>
            <v-list>
              <v-list-item title="Edit" aria-label="Edit customer" @click="open(item, 'form')" />
              <v-list-item title="Delete" aria-label="Delete customer" class="text-error" @click="open(item, 'delete')" />
            </v-list>
          </v-menu>
        </span>
      </template>
      <template #no-data>No customers found.</template>
    </v-data-table-server>
    <CustomerFormDialog v-model="formOpen" :customer="selected" @not-found="onCustomerNotFound" />
    <ConfirmDialog v-model="deleteOpen" title="Delete customer" message="Delete this customer?" confirm-text="Delete" confirm-color="error" :loading="deletion.isPending.value" @confirm="remove">
      <p>Delete {{ selected?.first_name }} {{ selected?.last_name }}?</p>
      <v-alert v-if="deleteMessage" type="error" variant="tonal" class="mt-4">{{ deleteMessage }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
