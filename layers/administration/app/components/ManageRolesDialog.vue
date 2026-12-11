<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AppError } from '../../../../app/types/api'
import { useRoles } from '../composables/useRoles'
import { useUpdateUserRolesMutation } from '../composables/useUserMutations'
import { useUser } from '../composables/useUsers'
import { calculateRbacDiff } from '../utils/rbacDiff'
import type { UserResponse } from '../types/users'

const props = defineProps<{ modelValue: boolean; user: UserResponse | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const id = computed(() => props.modelValue ? props.user?.id ?? null : null)
const { data: userDetail, isLoading: userLoading, isError: userError, refetch: refetchUser } = useUser(id)
const rolesParams = ref({ page: 0, size: 1000 })
const { data: roles, isLoading: rolesLoading, isError: rolesError, refetch: refetchRoles } = useRoles(rolesParams)
const mutation = useUpdateUserRolesMutation()
const selected = ref<number[]>([])
const initial = ref<number[]>([])
const initialized = ref(false)
const message = ref('')

watch(id, async (userId) => {
  initialized.value = false
  selected.value = []
  initial.value = []
  message.value = ''
  if (userId === null) return
  const { data, isSuccess, error } = await refetchUser()
  if (isSuccess && data) {
    initial.value = data.roles.map(role => role.id)
    selected.value = [...initial.value]
    initialized.value = true
  } else if (error instanceof AppError && error.kind === 'NOT_FOUND') {
    message.value = 'User no longer exists.'
  } else message.value = 'Unable to load the user.'
}, { immediate: true, flush: 'sync' })

/** Calculates only newly selected and newly removed role IDs. */
const diff = computed(() => {
  return calculateRbacDiff(initial.value, selected.value)
})
const isDirty = computed(() => diff.value.add.length > 0 || diff.value.remove.length > 0)

/** Sends one non-empty PATCH and disables saving until a real assignment change exists. */
async function save(): Promise<void> {
  if (id.value === null || !initialized.value || !isDirty.value || mutation.isPending.value) return
  message.value = ''
  try {
    await mutation.mutateAsync({ id: id.value, request: diff.value })
    emit('update:modelValue', false)
  } catch (error) {
    message.value = error instanceof AppError
      ? ['SERVER', 'NETWORK'].includes(error.kind) ? 'Unable to save. Please try again.' : error.message
      : 'Unable to save. Please try again.'
  }
}

/** Reloads both user assignments and the role selector after an error. */
async function reload(): Promise<void> {
  await Promise.all([refetchUser(), refetchRoles()])
}
</script>

<template>
  <v-dialog :model-value="modelValue" aria-labelledby="manage-roles-title" :persistent="mutation.isPending.value" max-width="500" @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title id="manage-roles-title" class="pa-6 pb-2">Manage Roles — {{ userDetail?.first_name ?? user?.first_name }} {{ userDetail?.last_name ?? user?.last_name }}</v-card-title>
      <v-card-text>
        <p class="mb-4">Select the roles to assign to this user.</p>
        <v-alert v-if="message" type="error" variant="tonal" class="mb-4">{{ message }}<v-btn variant="text" title="Reload roles" aria-label="Reload roles" @click="reload">Reload</v-btn></v-alert>
        <v-progress-linear v-if="userLoading || rolesLoading" indeterminate color="primary" />
        <v-alert v-else-if="userError || rolesError" type="error" variant="tonal">Unable to load roles or user.<v-btn variant="text" title="Retry role loading" aria-label="Retry role loading" @click="reload">Retry</v-btn></v-alert>
        <template v-else>
          <p v-if="!roles?.content.length">No roles available.</p>
          <v-checkbox v-for="role in roles?.content ?? []" :key="role.id" v-model="selected" :value="role.id" :label="role.role_name" :disabled="!initialized" color="primary" hide-details />
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-6">
        <v-spacer />
        <v-btn variant="outlined" :disabled="mutation.isPending.value" title="Cancel role assignment" aria-label="Cancel role assignment" @click="emit('update:modelValue', false)">Cancel</v-btn>
        <v-btn color="primary" variant="flat" :loading="mutation.isPending.value" :disabled="!isDirty || !initialized || userError || rolesError || userLoading || rolesLoading" title="Save role assignment changes" aria-label="Save role assignment changes" @click="save">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
