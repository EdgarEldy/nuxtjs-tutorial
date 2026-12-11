<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AppError } from '../../../../app/types/api'
import { usePermissions } from '../composables/usePermissions'
import { useUpdateRolePermissionsMutation } from '../composables/useRoleMutations'
import { useRoles } from '../composables/useRoles'
import { calculateRbacDiff } from '../utils/rbacDiff'
import type { RoleResponse } from '../types/roles'

const props = defineProps<{ modelValue: boolean; role: RoleResponse | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const params = ref({ page: 0, size: 1000 })
const { data, isLoading, isError, refetch } = usePermissions(params)
const { refetch: refetchRoles } = useRoles(params)
const mutation = useUpdateRolePermissionsMutation()
const initial = ref<number[]>([])
const selected = ref<number[]>([])
const message = ref('')
const initialized = ref(false)

watch([() => props.modelValue, () => props.role?.id], ([open]) => {
  initialized.value = false
  initial.value = []
  selected.value = []
  message.value = ''
  if (open && props.role) void reload()
}, { immediate: true, flush: 'sync' })

/** Calculates permission IDs to add and remove. */
const diff = computed(() => {
  return calculateRbacDiff(initial.value, selected.value)
})
const isDirty = computed(() => diff.value.add.length > 0 || diff.value.remove.length > 0)

/** Sends one non-empty permission diff and keeps the dialog open on failure. */
async function save(): Promise<void> {
  if (!props.role || !initialized.value || !isDirty.value || mutation.isPending.value) return
  message.value = ''
  try {
    await mutation.mutateAsync({ id: props.role.id, request: diff.value })
    emit('update:modelValue', false)
  } catch (error) {
    message.value = error instanceof AppError
      ? ['SERVER', 'NETWORK'].includes(error.kind) ? 'Unable to save. Please try again.' : error.message
      : 'Unable to save. Please try again.'
  }
}

/** Reloads the role snapshot and all permissions for assignment editing. */
async function reload(): Promise<void> {
  if (!props.role) return
  initialized.value = false
  const [roleResult, permissionResult] = await Promise.all([refetchRoles(), refetch()])
  if (!roleResult.isSuccess || !permissionResult.isSuccess || !roleResult.data || !permissionResult.data) {
    message.value = 'Unable to load role and permissions.'
    return
  }
  const latest = roleResult.data.content.find(role => role.id === props.role?.id)
  if (!latest) {
    message.value = 'Role no longer exists.'
    return
  }
  if (permissionResult.data.totalElements > permissionResult.data.content.length) {
    message.value = 'Unable to load all permissions.'
    return
  }
  initial.value = latest.permissions.map(permission => permission.id)
  selected.value = [...initial.value]
  message.value = ''
  initialized.value = true
}
</script>

<template>
  <v-dialog :model-value="modelValue" aria-labelledby="manage-permissions-title" :persistent="mutation.isPending.value" max-width="500" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title id="manage-permissions-title" class="pa-6 pb-2">Manage Permissions — {{ role?.role_name }}</v-card-title>
      <v-card-text>
        <p class="mb-4">Select the permissions to assign to this role.</p>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">{{ message }}<v-btn variant="text" title="Reload permission assignments" aria-label="Reload permission assignments" @click="reload">Reload</v-btn></v-alert>
        <v-progress-linear v-if="isLoading" indeterminate color="primary" />
        <v-alert v-else-if="isError" type="error" variant="tonal">Unable to load permissions.<v-btn variant="text" title="Retry permissions" aria-label="Retry permissions" @click="reload">Retry</v-btn></v-alert>
        <template v-else-if="initialized">
          <p v-if="!data?.content.length">No permissions available.</p>
          <v-checkbox v-for="permission in data?.content ?? []" :key="permission.id" v-model="selected" :value="permission.id" :label="`${permission.resource}:${permission.action}`" color="primary" hide-details />
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="mutation.isPending.value" title="Cancel permission assignment" aria-label="Cancel permission assignment" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn color="primary" variant="flat" :loading="mutation.isPending.value" :disabled="!role || !initialized || !isDirty || isLoading" title="Save permission assignment changes" aria-label="Save permission assignment changes" @click="save">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
