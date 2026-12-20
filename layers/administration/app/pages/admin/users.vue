<script setup lang="ts">
import { computed, ref } from 'vue'
import { AppError } from '../../../../../app/types/api'
import { useProfile } from '../../../../auth/app/composables/useProfile'
import { useUsers } from '../../composables/useUsers'
import { useDeleteUserMutation, useLockUserMutation, useUnlockUserMutation } from '../../composables/useUserMutations'
import EditUserDialog from '../../components/EditUserDialog.vue'
import ManageRolesDialog from '../../components/ManageRolesDialog.vue'
import type { UserResponse } from '../../types/users'
import { isLockSelfProhibited } from '../../utils/accountProtection'

definePageMeta({ middleware: ['authenticated', 'admin'], ssr: false })

const { data: currentUser, isError: profileError, refetch: refetchProfile } = useProfile()
const page = ref(1)
const size = ref(10)
const sort = ref('')
const params = computed(() => ({ page: page.value - 1, size: size.value, sort: sort.value }))
const { data, isFetching, isPlaceholderData, isError, refetch } = useUsers(params)
const deleteMutation = useDeleteUserMutation()
const lockMutation = useLockUserMutation()
const unlockMutation = useUnlockUserMutation()
const selected = ref<UserResponse | null>(null)
const editOpen = ref(false)
const rolesOpen = ref(false)
const deleteOpen = ref(false)
const actionError = ref('')
const retryUser = ref<UserResponse | null>(null)
const headers = [
  { title: 'User', key: 'username', sortable: false },
  { title: 'Email', key: 'email', sortable: false },
  { title: 'Roles', key: 'roles', sortable: false },
  { title: 'Status', key: 'status', sortable: false },
  { title: 'Actions', key: 'actions', sortable: false, align: 'end' as const },
]

/** Displays normalized request failures while leaving the selected row visible. */
function showError(error: unknown): void {
  if (error instanceof AppError && ['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.kind)) return
  actionError.value = error instanceof AppError && !['SERVER', 'NETWORK'].includes(error.kind)
    ? error.message
    : 'Unable to complete the request. Please try again.'
}

/** Opens a user action and clears stale action feedback. */
function open(user: UserResponse, target: 'edit' | 'roles' | 'delete'): void {
  selected.value = user
  actionError.value = ''
  retryUser.value = null
  if (target === 'edit') editOpen.value = true
  if (target === 'roles') rolesOpen.value = true
  if (target === 'delete') deleteOpen.value = true
}

/** Prevents self-lock and otherwise toggles account lock status. */
async function toggleLock(user: UserResponse): Promise<void> {
  if (!currentUser.value
    ? !user.account_locked
    : isLockSelfProhibited(user, currentUser.value.id)) return
  actionError.value = ''
  retryUser.value = null
  try {
    if (user.account_locked) await unlockMutation.mutateAsync(user.id)
    else await lockMutation.mutateAsync(user.id)
  } catch (error) {
    showError(error)
    if (!(error instanceof AppError) || error.kind === 'SERVER' || error.kind === 'NETWORK') retryUser.value = user
  }
}

/** Deletes the selected user and retains the confirmation on API failure. */
async function confirmDelete(): Promise<void> {
  if (!selected.value) return
  actionError.value = ''
  try {
    await deleteMutation.mutateAsync(selected.value.id)
    deleteOpen.value = false
  } catch (error) {
    showError(error)
  }
}
</script>

<template>
  <div class="pa-6">
    <div class="d-flex align-center justify-space-between mb-4">
      <span class="text-body-2 text-medium-emphasis">{{ data?.totalElements ?? 0 }} users total</span>
    </div>
    <ErrorBanner v-if="isError" message="Unable to load users." @retry="refetch()" />
    <ErrorBanner v-if="profileError && !currentUser" title="Unable to verify your account" message="Locking is disabled until your account can be verified." @retry="refetchProfile()" />
    <v-alert v-if="actionError && !deleteOpen" type="error" variant="tonal" class="mb-4" closable @click:close="actionError = ''">
      {{ actionError }}
      <v-btn v-if="retryUser" variant="text" title="Retry lock or unlock" aria-label="Retry lock or unlock" @click="toggleLock(retryUser)">Retry</v-btn>
    </v-alert>
    <v-data-table-server v-if="!isError" v-model:page="page" v-model:items-per-page="size" :headers="headers" :items="isPlaceholderData ? [] : data?.content ?? []" :items-length="data?.totalElements ?? 0" :loading="isFetching" :items-per-page-options="[10, 25, 50, 100]" class="rounded-lg">
      <template #[`item.username`]="{ item }">
        <div class="d-flex align-center ga-3">
          <v-avatar color="primary" size="32">{{ item.first_name?.charAt(0).toUpperCase() || item.last_name?.charAt(0).toUpperCase() || item.username?.charAt(0).toUpperCase() || '?' }}</v-avatar>
          <strong v-if="item.first_name || item.last_name">{{ item.first_name }} {{ item.last_name }}</strong>
          <strong v-else>{{ item.username }}</strong>
        </div>
      </template>
      <template #[`item.roles`]="{ item }">
        <v-chip v-for="role in item.roles" :key="role.id" color="primary" size="small" class="mr-1">{{ role.role_name }}</v-chip>
        <span v-if="!item.roles.length" class="text-medium-emphasis">No roles</span>
      </template>
      <template #[`item.status`]="{ item }">
        <v-chip :color="item.account_locked ? 'error' : item.enabled ? 'success' : 'warning'" size="small">{{ item.account_locked ? 'Locked' : item.enabled ? 'Active' : 'Inactive' }}</v-chip>
      </template>
      <template #[`item.actions`]="{ item }">
        <span v-role="'ADMIN'">
          <v-menu>
            <template #activator="{ props }">
              <v-btn v-bind="props" icon="mdi-dots-vertical" variant="text" title="Open user actions" aria-label="Open user actions" />
            </template>
            <v-list>
              <v-list-item title="Edit" aria-label="Edit user" @click="open(item, 'edit')" />
              <v-list-item title="Manage roles" aria-label="Manage user roles" @click="open(item, 'roles')" />
              <v-list-item :title="item.account_locked ? 'Unlock' : 'Lock'" :aria-label="item.account_locked ? 'Unlock user' : 'Lock user'" :disabled="(!item.account_locked && (!currentUser || currentUser.id === item.id)) || lockMutation.isPending.value || unlockMutation.isPending.value" @click="toggleLock(item)" />
              <v-list-item title="Delete" aria-label="Delete user" class="text-error" @click="open(item, 'delete')" />
            </v-list>
          </v-menu>
        </span>
      </template>
      <template #no-data>No users found.</template>
    </v-data-table-server>
    <EditUserDialog v-model="editOpen" :user="selected" />
    <ManageRolesDialog v-model="rolesOpen" :user="selected" />
    <ConfirmDialog v-model="deleteOpen" title="Delete user" message="Delete this user?" confirm-text="Delete" confirm-color="error" :loading="deleteMutation.isPending.value" @confirm="confirmDelete">
      <p>Delete {{ selected?.username }}?</p>
      <v-alert v-if="actionError" type="error" variant="tonal" class="mt-4">{{ actionError }}</v-alert>
    </ConfirmDialog>
  </div>
</template>
