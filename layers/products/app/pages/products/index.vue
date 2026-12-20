<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ConfirmDialog from '../../../../../app/components/ui/ConfirmDialog.vue'
import EmptyState from '../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../app/components/ui/LoadingSpinner.vue'
import PageHeader from '../../../../../app/components/ui/PageHeader.vue'
import ProductFormDialog from '../../components/ProductFormDialog.vue'
import { useCategoryOptions } from '../../composables/useCategoryOptions'
import { useDeleteProductMutation } from '../../composables/useProductMutations'
import { useProducts } from '../../composables/useProducts'
import type { ProductResponse } from '../../types/products'
import { productDeletionError } from '../../utils/productDeletionError'

// Vuetify pages start at one; the contract uses zero-based pages.
const page = ref(1)
const size = ref(10)
const name = ref('')
const debouncedName = ref('')
const category = ref<number | null>(null)
const minPrice = ref('')
const maxPrice = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

watch(name, (value) => {
  clearTimeout(timer)
  page.value = 1
  timer = setTimeout(() => {
    page.value = 1
    debouncedName.value = value.trim()
  }, 300)
})
watch([category, minPrice, maxPrice], () => { page.value = 1 })
onBeforeUnmount(() => clearTimeout(timer))

/**
 * Checks an optional price filter without treating zero as an empty value.
 * @param value - The field's raw text value.
 * @returns Whether the entered value cannot be applied as a filter.
 */
function invalidPrice(value: string): boolean {
  return value !== '' && (!Number.isFinite(Number(value)) || Number(value) <= 0)
}
const invalidFilters = computed(() => invalidPrice(minPrice.value) || invalidPrice(maxPrice.value))

const params = computed(() => ({
  page: page.value - 1,
  size: size.value,
  categoryId: category.value,
  productName: debouncedName.value,
  minPrice: minPrice.value !== '' && !invalidPrice(minPrice.value) ? Number(minPrice.value) : null,
  maxPrice: maxPrice.value !== '' && !invalidPrice(maxPrice.value) ? Number(maxPrice.value) : null,
}))

const categories = useCategoryOptions()
const { data, isPending, isFetching, isPlaceholderData, isError, refetch, suspense } = useProducts(params)
// Blocking on the server lets Nitro render the list in the initial public HTML.
if (import.meta.server) await suspense()

const deletion = useDeleteProductMutation()
const selected = ref<ProductResponse | null>(null)
const formOpen = ref(false)
const deleteOpen = ref(false)
const pageMessage = ref('')
const deleteMessage = ref('')
const rowErrors = ref<Record<number, string>>({})
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const headers = [
  { title: 'Name', key: 'product_name', sortable: false },
  { title: 'Category', key: 'category_name', sortable: false },
  { title: 'Price', key: 'unit_price', sortable: false },
  { title: 'Status', key: 'active', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

/**
 * Opens an administrative dialog for the selected product and clears stale feedback.
 * @param product - Existing product, or null when creating.
 * @param target - Dialog to show.
 * @returns Nothing; dialog state is updated.
 */
function open(product: ProductResponse | null, target: 'form' | 'delete'): void {
  selected.value = product
  deleteMessage.value = ''
  pageMessage.value = ''
  if (target === 'form') formOpen.value = true
  else deleteOpen.value = true
}

/**
 * Keeps a missing edit visible after closing the dialog and refreshes the list.
 * @returns Nothing; the list is refreshed asynchronously.
 */
function onProductNotFound(): void {
  pageMessage.value = 'The product or its category no longer exists.'
  void refetch()
}

/**
 * Deletes a product while retaining its row and confirmation on a rejection.
 * @returns A promise that settles after the deletion request.
 */
async function remove(): Promise<void> {
  const product = selected.value
  if (!product || deletion.isPending.value) return
  deleteMessage.value = ''
  try {
    await deletion.mutateAsync(product.id)
    deleteOpen.value = false
  } catch (error) {
    const normalized = productDeletionError(error, 'Unable to delete the product. Please try again.')
    if (normalized) {
      deleteMessage.value = normalized
      rowErrors.value = { ...rowErrors.value, [product.id]: normalized }
    }
  }
}
</script>

<template>
  <div class="pa-6">
    <PageHeader title="Products" subtitle="Browse and manage the product catalog" />
    <v-alert v-if="pageMessage" type="warning" variant="tonal" class="mb-4" closable @click:close="pageMessage = ''">{{ pageMessage }}</v-alert>
    <v-card rounded="lg" class="mb-4 pa-4">
      <v-row>
        <v-col cols="12" sm="6" md="3">
          <v-text-field v-model="name" label="Search products" variant="outlined" density="compact" hide-details />
        </v-col>
        <v-col cols="12" sm="6" md="3">
          <v-select
            v-model="category"
            label="Category"
            variant="outlined"
            density="compact"
            clearable
            hide-details
            :items="categories.data.value?.content ?? []"
            item-title="category_name"
            item-value="id"
            :loading="categories.isFetching.value"
          />
          <v-alert v-if="categories.isError.value" type="error" density="compact" class="mt-2">
            Unable to load categories.
            <v-btn variant="text" @click="categories.refetch()">Retry</v-btn>
          </v-alert>
        </v-col>
        <v-col cols="6" md="3">
          <v-text-field
            v-model="minPrice"
            type="number"
            min="0"
            label="Min price"
            variant="outlined"
            density="compact"
            :error-messages="invalidPrice(minPrice) ? 'Price must be greater than zero' : []"
          />
        </v-col>
        <v-col cols="6" md="3">
          <v-text-field
            v-model="maxPrice"
            type="number"
            min="0"
            label="Max price"
            variant="outlined"
            density="compact"
            :error-messages="invalidPrice(maxPrice) ? 'Price must be greater than zero' : []"
          />
        </v-col>
      </v-row>
    </v-card>
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ invalidFilters ? 'Invalid filters' : `${data?.totalElements ?? 0} products total` }}</span>
      <ClientOnly>
        <v-btn v-role="'ADMIN'" color="primary" prepend-icon="mdi-plus" :disabled="isFetching || invalidFilters" title="Create product" aria-label="Create product" @click="open(null, 'form')">
          New Product
        </v-btn>
      </ClientOnly>
    </div>
    <v-alert v-if="invalidFilters" type="warning" variant="tonal">Enter prices greater than zero to apply the filters.</v-alert>
    <LoadingSpinner v-else-if="isPending" label="Loading products" />
    <ErrorBanner v-else-if="isError" message="Unable to load products." @retry="refetch()" />
    <EmptyState v-else-if="!isFetching && !data?.totalElements" title="No products found" description="There are no products to display." />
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
      <template #[`item.product_name`]="{ item }">
        <NuxtLink :to="`/products/${item.id}`" class="font-weight-bold text-primary">{{ item.product_name }}</NuxtLink>
        <v-alert v-if="rowErrors[item.id]" type="error" variant="tonal" density="compact" class="my-2">{{ rowErrors[item.id] }}</v-alert>
      </template>
      <template #[`item.category_name`]="{ item }"><v-chip size="small" color="primary">{{ item.category_name }}</v-chip></template>
      <template #[`item.unit_price`]="{ item }">{{ money.format(item.unit_price) }}</template>
      <template #[`item.active`]="{ item }"><v-chip size="small" :color="item.active ? 'success' : undefined">{{ item.active ? 'Active' : 'Inactive' }}</v-chip></template>
      <template #[`item.actions`]="{ item }">
        <ClientOnly>
          <span v-role="'ADMIN'">
            <v-menu>
              <template #activator="{ props }">
                <v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" :disabled="isFetching" :title="`Actions for ${item.product_name}`" :aria-label="`Actions for ${item.product_name}`" />
              </template>
              <v-list>
                <v-list-item title="Edit" aria-label="Edit product" @click="open(item, 'form')" />
                <v-list-item title="Delete" aria-label="Delete product" class="text-error" @click="open(item, 'delete')" />
              </v-list>
            </v-menu>
          </span>
        </ClientOnly>
      </template>
      <template #no-data>No products found.</template>
    </v-data-table-server>
    <ProductFormDialog v-model="formOpen" :product="selected" @not-found="onProductNotFound" />
    <ConfirmDialog v-model="deleteOpen" title="Delete product" message="Delete this product?" confirm-text="Delete" confirm-color="error" :loading="deletion.isPending.value" @confirm="remove">
      <p>Delete {{ selected?.product_name }}?</p>
      <v-alert v-if="deleteMessage" type="error" variant="tonal" class="mt-4">{{ deleteMessage }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
