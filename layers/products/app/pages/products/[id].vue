<script setup lang="ts">
import { computed } from 'vue'
import EmptyState from '../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../app/components/ui/LoadingSpinner.vue'
import { AppError } from '../../../../../app/types/api'
import { useProduct } from '../../composables/useProducts'

// A computed route identifier updates the query when Nuxt reuses this page.
const route = useRoute()
const id = computed(() => {
  const raw = route.params.id
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) ? value : null
})
const { data, error, isPending, isError, refetch, suspense } = useProduct(id)
// Blocking on the server lets Nitro render the product detail in the initial public HTML.
if (import.meta.server) await suspense()
const notFound = computed(() => id.value === null || (error.value instanceof AppError && error.value.kind === 'NOT_FOUND'))
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
// The primary image anchors the card; detail images still list every image, primary included.
const primaryImage = computed(() => data.value?.images.find(image => image.is_primary) ?? data.value?.images[0] ?? null)
</script>

<template>
  <div class="pa-6">
    <NuxtLink to="/products" class="back-link">
      <v-btn variant="text" prepend-icon="mdi-arrow-left" class="mb-4">Products</v-btn>
    </NuxtLink>
    <EmptyState v-if="notFound" title="Product not found" description="This product no longer exists." />
    <LoadingSpinner v-else-if="isPending" label="Loading product" />
    <ErrorBanner v-else-if="isError" message="Unable to load the product." @retry="refetch()" />
    <template v-else-if="data">
      <v-card rounded="lg" class="mb-6">
        <v-img v-if="primaryImage" :src="primaryImage.image_url" :alt="primaryImage.alt_text" height="260" cover />
        <v-card-title class="pa-6 pb-2">{{ data.product_name }}</v-card-title>
        <v-card-text>
          <div class="mb-2"><v-chip size="small" color="primary">{{ data.category_name }}</v-chip></div>
          <div class="text-h6">{{ money.format(data.unit_price) }}</div>
          <p class="my-3">{{ data.description }}</p>
          <v-chip size="small" :color="data.active ? 'success' : undefined">{{ data.active ? 'Active' : 'Inactive' }}</v-chip>
        </v-card-text>
      </v-card>
      <h2 class="text-h6 mb-4">Images</h2>
      <EmptyState v-if="data.images.length === 0" title="No images found" description="This product has no images." />
      <v-row v-else>
        <v-col v-for="image in data.images" :key="image.id" cols="12" sm="6" md="4">
          <v-card rounded="lg">
            <v-img :src="image.image_url" :alt="image.alt_text" height="220" cover />
            <v-card-text class="d-flex align-center justify-space-between">
              <span>{{ image.alt_text }}</span>
              <v-chip v-if="image.is_primary" size="small" color="primary">Primary</v-chip>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </template>
  </div>
</template>

<style scoped>
.back-link { text-decoration: none; }
</style>
