<script setup lang="ts">
import { computed, ref } from 'vue'
import PermissionFormDialog from '../../components/PermissionFormDialog.vue'
import { usePermissions } from '../../composables/usePermissions'
import { useDeletePermissionMutation } from '../../composables/usePermissionMutations'
import type { PermissionResponse } from '../../types/permissions'
import { rbacDeletionError } from '../../utils/rbacDeletionError'

definePageMeta({ middleware: ['authenticated', 'admin'], ssr: false })

const page = ref(1)
const size = ref(10)
const params = computed(() => ({ page: page.value - 1, size: size.value }))
const { data, isFetching, isPlaceholderData, isError, refetch } = usePermissions(params)
const mutation = useDeletePermissionMutation()
const selected = ref<PermissionResponse | null>(null)
const formOpen = ref(false)
const deleteOpen = ref(false)
const message = ref('')
const headers = [
  { title: 'Permission', key: 'permission', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

/** Opens confirmation for a permission deletion. */
function confirm(permission: PermissionResponse): void {
  selected.value = permission
  message.value = ''
  deleteOpen.value = true
}

/** Deletes a permission and keeps assigned rows visible on 422. */
async function remove(): Promise<void> {
  if (!selected.value || mutation.isPending.value) return
  message.value = ''
  try {
    await mutation.mutateAsync(selected.value.id)
    deleteOpen.value = false
  } catch (error) {
    const normalized = rbacDeletionError(error, 'Unable to delete the permission. Please try again.')
    if (normalized) message.value = normalized
  }
}
</script>

<template>
  <div class="pa-6">
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ data?.totalElements ?? 0 }} permissions total</span>
      <v-btn v-role="'ADMIN'" color="primary" prepend-icon="mdi-plus" title="Create permission" aria-label="Create permission" @click="formOpen = true">New Permission</v-btn>
    </div>
    <ErrorBanner v-if="isError" message="Unable to load permissions." @retry="refetch()" />
    <v-data-table-server v-if="!isError" v-model:page="page" v-model:items-per-page="size" :headers="headers" :items="isPlaceholderData ? [] : data?.content ?? []" :items-length="data?.totalElements ?? 0" :loading="isFetching" :items-per-page-options="[10, 25, 50, 100]" class="rounded-lg">
      <template #[`item.permission`]="{ item }"><code>{{ item.resource }}:{{ item.action }}</code></template>
      <template #[`item.actions`]="{ item }">
        <span v-role="'ADMIN'">
          <v-menu>
            <template #activator="{ props }"><v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" title="Open permission actions" aria-label="Open permission actions" /></template>
            <v-list><v-list-item title="Delete" aria-label="Delete permission" class="text-error" @click="confirm(item)" /></v-list>
          </v-menu>
        </span>
      </template>
      <template #no-data>No permissions found.</template>
    </v-data-table-server>
    <PermissionFormDialog v-model="formOpen" />
    <ConfirmDialog v-model="deleteOpen" title="Delete permission" message="Delete this permission?" confirm-text="Delete" confirm-color="error" :loading="mutation.isPending.value" @confirm="remove">
      <p>Delete {{ selected?.resource }}:{{ selected?.action }}?</p>
      <v-alert v-if="message" type="error" variant="tonal" class="mt-4">{{ message }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
