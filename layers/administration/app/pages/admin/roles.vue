<script setup lang="ts">
import { computed, ref } from 'vue'
import RoleFormDialog from '../../components/RoleFormDialog.vue'
import ManagePermissionsDialog from '../../components/ManagePermissionsDialog.vue'
import { useRoles } from '../../composables/useRoles'
import { useDeleteRoleMutation } from '../../composables/useRoleMutations'
import type { RoleResponse } from '../../types/roles'
import { rbacDeletionError } from '../../utils/rbacDeletionError'

definePageMeta({ middleware: ['authenticated', 'admin'], ssr: false })

const page = ref(1)
const size = ref(10)
const params = computed(() => ({ page: page.value - 1, size: size.value }))
const { data, isFetching, isPlaceholderData, isError, refetch } = useRoles(params)
const mutation = useDeleteRoleMutation()
const selected = ref<RoleResponse | null>(null)
const formOpen = ref(false)
const permissionsOpen = ref(false)
const deleteOpen = ref(false)
const message = ref('')
const headers = [
  { title: 'Role', key: 'role_name', sortable: false },
  { title: 'Permissions', key: 'permissions', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

/** Opens one role action and clears stale API feedback. */
function open(role: RoleResponse | null, target: 'form' | 'permissions' | 'delete'): void {
  selected.value = role
  message.value = ''
  if (target === 'form') formOpen.value = true
  if (target === 'permissions') permissionsOpen.value = true
  if (target === 'delete') deleteOpen.value = true
}

/** Deletes a role while retaining its row and confirmation on 422 or another error. */
async function remove(): Promise<void> {
  if (!selected.value || mutation.isPending.value) return
  message.value = ''
  try {
    await mutation.mutateAsync(selected.value.id)
    deleteOpen.value = false
  } catch (error) {
    const normalized = rbacDeletionError(error, 'Unable to delete the role. Please try again.')
    if (normalized) message.value = normalized
  }
}
</script>

<template>
  <div class="pa-6">
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ data?.totalElements ?? 0 }} roles total</span>
      <v-btn v-role="'ADMIN'" color="primary" prepend-icon="mdi-plus" title="Create role" aria-label="Create role" @click="open(null, 'form')">New Role</v-btn>
    </div>
    <ErrorBanner v-if="isError" message="Unable to load roles." @retry="refetch()" />
    <v-data-table-server v-if="!isError" v-model:page="page" v-model:items-per-page="size" :headers="headers" :items="isPlaceholderData ? [] : data?.content ?? []" :items-length="data?.totalElements ?? 0" :loading="isFetching" :items-per-page-options="[10, 25, 50, 100]" class="rounded-lg">
      <template #[`item.role_name`]="{ item }"><strong>{{ item.role_name }}</strong></template>
      <template #[`item.permissions`]="{ item }"><v-chip size="small" color="primary">{{ item.permissions.length }} permissions</v-chip></template>
      <template #[`item.actions`]="{ item }">
        <span v-role="'ADMIN'">
          <v-menu>
            <template #activator="{ props }"><v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" title="Open role actions" aria-label="Open role actions" /></template>
            <v-list>
              <v-list-item title="Edit" aria-label="Edit role" @click="open(item, 'form')" />
              <v-list-item title="Manage permissions" aria-label="Manage role permissions" @click="open(item, 'permissions')" />
              <v-list-item title="Delete" aria-label="Delete role" class="text-error" @click="open(item, 'delete')" />
            </v-list>
          </v-menu>
        </span>
      </template>
      <template #no-data>No roles found.</template>
    </v-data-table-server>
    <RoleFormDialog v-model="formOpen" :role="selected" />
    <ManagePermissionsDialog v-model="permissionsOpen" :role="selected" />
    <ConfirmDialog v-model="deleteOpen" title="Delete role" message="Delete this role?" confirm-text="Delete" confirm-color="error" :loading="mutation.isPending.value" @confirm="remove">
      <p>Delete {{ selected?.role_name }}?</p>
      <v-alert v-if="message" type="error" variant="tonal" class="mt-4">{{ message }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
