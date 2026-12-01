<script setup lang="ts">
// Nuxt layouts wrap pages through their default slot rather than a router outlet.
</script>

<template>
  <v-main class="auth-page">
    <v-card class="auth-card" theme="dark" variant="flat" rounded="xl">
      <div class="brand">
        <v-avatar color="primary" rounded="lg" size="48"><v-icon icon="mdi-storefront-outline" /></v-avatar>
        <strong>ShopAdmin</strong>
      </div>
      <slot />
    </v-card>
  </v-main>
</template>

<style scoped>
.auth-page { min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #0c0d20; }
.auth-card { width: 100%; max-width: 500px; padding: clamp(24px, 6vw, 44px); background: #16183b; border: 1px solid #282c52; }
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 36px; font-size: 1.25rem; }
</style>
