<script setup lang="ts">
// The forbidden state must remain reachable without recursively invoking the admin guard.
definePageMeta({ layout: 'default' })
</script>

<template>
  <section class="forbidden">
    <v-icon icon="mdi-lock-outline" color="error" size="48" />
    <h1>Access denied</h1>
    <p>You do not have permission to view this page.</p>
    <NuxtLink to="/">Back to dashboard</NuxtLink>
  </section>
</template>

<style scoped>
.forbidden { min-height: 50vh; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 1rem; text-align: center; }
</style>
