<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import ErrorBanner from '../../../../app/components/ui/ErrorBanner.vue'
import LoadingSpinner from '../../../../app/components/ui/LoadingSpinner.vue'
import EditProfileDialog from '../components/EditProfileDialog.vue'
import { useProfile } from '../composables/useProfile'

// Middleware verifies the browser session before protected data can render.
definePageMeta({ layout: 'default', middleware: ['authenticated'] })
const auth = useAuthStore()
const { data, isLoading, isError, error, refetch } = useProfile()
const editing = ref(false)
</script>

<template>
  <section class="profile-page">
    <h1 class="mb-6">Profile</h1>
    <LoadingSpinner v-if="isLoading" label="Loading profile" />
    <v-alert v-else-if="isError && error instanceof AppError && error.kind === 'NOT_FOUND'" type="info" variant="tonal">Profile not found.</v-alert>
    <ErrorBanner v-else-if="isError" message="Unable to load your profile. Please try again." @retry="refetch()" />
    <v-alert v-else-if="!data" type="info" variant="tonal">Profile information is unavailable.</v-alert>
    <div v-else class="profile-grid">
      <v-card variant="flat" class="profile-card">
        <div class="card-heading">
          <h2>Personal info</h2>
          <v-btn v-if="auth.isAdmin" v-role="'ADMIN'" variant="outlined" color="primary" @click="editing = true">Edit</v-btn>
        </div>
        <p v-if="!auth.isAdmin" class="notice">Only administrators can edit profile information.</p>
        <v-alert v-if="!data.first_name || !data.last_name" type="warning" variant="tonal" class="mx-6 mb-4">Your profile is missing a first or last name.</v-alert>
        <v-divider />
        <v-card-text>
          <div class="identity">
            <v-avatar color="primary" size="72">{{ data.first_name?.charAt(0).toUpperCase() || data.last_name?.charAt(0).toUpperCase() || data.username?.charAt(0).toUpperCase() || '?' }}</v-avatar>
            <div>
              <h3>{{ data.first_name || data.last_name ? `${data.first_name} ${data.last_name}` : data.username }}</h3>
              <p>{{ data.email }}</p>
              <v-chip v-for="role in auth.roles" :key="role" color="primary" variant="tonal" size="small" class="mr-2 mt-2">{{ role }}</v-chip>
            </div>
          </div>
          <v-text-field :model-value="data.first_name" label="First name" variant="outlined" readonly />
          <v-text-field :model-value="data.last_name" label="Last name" variant="outlined" readonly />
          <v-text-field :model-value="data.username" label="Username" variant="outlined" readonly />
          <v-text-field :model-value="data.email" label="Email" variant="outlined" readonly />
        </v-card-text>
      </v-card>
      <v-card variant="flat" class="profile-card">
        <div class="card-heading"><h2>Permissions</h2></div>
        <v-divider />
        <v-card-text>
          <p v-if="!auth.permissions.length">No permissions assigned.</p>
          <v-chip v-for="permission in auth.permissions" :key="permission" color="primary" variant="tonal" class="mr-2 mb-2">{{ permission }}</v-chip>
        </v-card-text>
      </v-card>
      <EditProfileDialog v-if="auth.isAdmin" v-model="editing" :user="data" @reload="refetch()" />
    </div>
  </section>
</template>

<style scoped>
.profile-page { max-width: 1100px; margin: 0 auto; }
.profile-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; align-items: start; }
.profile-card { border: 1px solid rgba(var(--v-theme-on-surface), 0.1); }
.card-heading { display: flex; justify-content: space-between; align-items: center; padding: 20px 24px; }
.identity { display: flex; align-items: center; gap: 20px; margin: 12px 0 28px; }
.notice { margin: 0 24px 16px; }
@media (max-width: 760px) { .profile-grid { grid-template-columns: 1fr; } }
</style>
