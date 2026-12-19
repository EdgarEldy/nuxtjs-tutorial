<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmDialog from '../../../../../app/components/ui/ConfirmDialog.vue'
import EmptyState from '../../../../../app/components/ui/EmptyState.vue'
import ErrorBanner from '../../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../../app/components/ui/LoadingSpinner.vue'
import PageHeader from '../../../../../app/components/ui/PageHeader.vue'
import CategoryFormDialog from '../../components/CategoryFormDialog.vue'
import { useCategories } from '../../composables/useCategories'
import { useDeleteCategoryMutation } from '../../composables/useCategoryMutations'
import type { CategoryResponse } from '../../types/categories'
import { categoryDeletionError } from '../../utils/categoryDeletionError'

// Vuetify pages start at one; the contract uses zero-based pages.
const page = ref(1)
const size = ref(10)
const params = computed(() => ({ page: page.value - 1, size: size.value }))
const { data, isPending, isFetching, isPlaceholderData, isError, refetch, suspense } = useCategories(params)
// Blocking on the server lets Nitro render the list in the initial public HTML.
if (import.meta.server) await suspense()

const deletion = useDeleteCategoryMutation()
const selected = ref<CategoryResponse | null>(null)
const formOpen = ref(false)
const deleteOpen = ref(false)
const pageMessage = ref('')
const deleteMessage = ref('')
const rowErrors = ref<Record<number, string>>({})
const headers = [
  { title: 'Name', key: 'category_name', sortable: false },
  { title: 'Created', key: 'created_at', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

/**
 * Opens an administrative dialog for the selected category and clears stale feedback.
 * @param category - Existing category, or null when creating.
 * @param target - Dialog to show.
 * @returns Nothing; dialog state is updated.
 */
function open(category: CategoryResponse | null, target: 'form' | 'delete'): void {
  selected.value = category
  deleteMessage.value = ''
  pageMessage.value = ''
  if (target === 'form') formOpen.value = true
  else deleteOpen.value = true
}

/**
 * Keeps a missing edit visible after closing the dialog and refreshes the list.
 * @returns Nothing; the list is refreshed asynchronously.
 */
function onCategoryNotFound(): void {
  pageMessage.value = 'This category no longer exists.'
  void refetch()
}

/**
 * Deletes a category while retaining its row and confirmation on a 422 or another error.
 * @returns A promise that settles after the deletion request.
 */
async function remove(): Promise<void> {
  const category = selected.value
  if (!category || deletion.isPending.value) return
  deleteMessage.value = ''
  try {
    await deletion.mutateAsync(category.id)
    deleteOpen.value = false
  } catch (error) {
    const normalized = categoryDeletionError(error, 'Unable to delete the category. Please try again.')
    if (normalized) {
      deleteMessage.value = normalized
      rowErrors.value = { ...rowErrors.value, [category.id]: normalized }
    }
  }
}
</script>

<template>
  <div class="pa-6">
    <PageHeader title="Categories" subtitle="Browse and manage the product categories" />
    <v-alert v-if="pageMessage" type="warning" variant="tonal" class="mb-4" closable @click:close="pageMessage = ''">{{ pageMessage }}</v-alert>
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ data?.totalElements ?? 0 }} categories total</span>
      <ClientOnly>
        <v-btn v-role="'ADMIN'" color="primary" prepend-icon="mdi-plus" :disabled="isFetching" title="Create category" aria-label="Create category" @click="open(null, 'form')">
          New Category
        </v-btn>
      </ClientOnly>
    </div>
    <LoadingSpinner v-if="isPending" label="Loading categories" />
    <ErrorBanner v-else-if="isError" message="Unable to load categories." @retry="refetch()" />
    <EmptyState v-else-if="!isFetching && !data?.totalElements" title="No categories found" description="There are no categories to display." />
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
      <template #[`item.category_name`]="{ item }">
        <NuxtLink :to="`/categories/${item.id}`" class="font-weight-bold text-primary">{{ item.category_name }}</NuxtLink>
        <v-alert v-if="rowErrors[item.id]" type="error" variant="tonal" density="compact" class="my-2">{{ rowErrors[item.id] }}</v-alert>
      </template>
      <template #[`item.created_at`]="{ item }">{{ item.created_at }}</template>
      <template #[`item.actions`]="{ item }">
        <ClientOnly>
          <span v-role="'ADMIN'">
            <v-menu>
              <template #activator="{ props }">
                <v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" :disabled="isFetching" :title="`Actions for ${item.category_name}`" :aria-label="`Actions for ${item.category_name}`" />
              </template>
              <v-list>
                <v-list-item title="Edit" aria-label="Edit category" @click="open(item, 'form')" />
                <v-list-item title="Delete" aria-label="Delete category" class="text-error" @click="open(item, 'delete')" />
              </v-list>
            </v-menu>
          </span>
        </ClientOnly>
      </template>
      <template #no-data>No categories found.</template>
    </v-data-table-server>
    <CategoryFormDialog v-model="formOpen" :category="selected" @not-found="onCategoryNotFound" />
    <ConfirmDialog v-model="deleteOpen" title="Delete category" message="Delete this category?" confirm-text="Delete" confirm-color="error" :loading="deletion.isPending.value" @confirm="remove">
      <p>Delete {{ selected?.category_name }}?</p>
      <v-alert v-if="deleteMessage" type="error" variant="tonal" class="mt-4">{{ deleteMessage }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
