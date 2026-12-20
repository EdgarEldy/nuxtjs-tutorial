<script setup lang="ts">
import { useAuthStore } from './stores/auth'

const auth = useAuthStore()
const { visible, message, color } = useSnackbar()
</script>

<template>
  <v-app>
    <NuxtRouteAnnouncer />
    <ClientOnly>
      <v-alert v-if="auth.storageError" type="error" variant="tonal" role="alert">
        Browser storage is unavailable. Old credentials may remain; clear this site's storage.
      </v-alert>
    </ClientOnly>
    <!-- NuxtLayout and NuxtPage render the selected layout and file-based route. -->
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <v-snackbar v-model="visible" :color="color">{{ message }}</v-snackbar>
  </v-app>
</template>
