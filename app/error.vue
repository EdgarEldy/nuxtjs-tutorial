<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)

/**
 * Clears Nuxt's error state before returning to a safe route.
 * @returns A promise that settles after navigation.
 */
async function goHome(): Promise<void> {
  await clearError({ redirect: '/' })
}
</script>

<template>
  <v-app>
    <v-main class="error-page">
      <v-avatar color="primary" variant="tonal" rounded="xl" size="76">
        <v-icon icon="mdi-map-marker-question-outline" size="38" />
      </v-avatar>
      <div class="code">{{ error.statusCode }}</div>
      <h1>{{ notFound ? 'Page not found' : 'Something went wrong' }}</h1>
      <p>{{ notFound ? 'The page may have moved, or the address might be incorrect.' : 'Please try again later.' }}</p>
      <v-btn color="primary" prepend-icon="mdi-arrow-left" class="mt-6" @click="goHome">Back to dashboard</v-btn>
    </v-main>
  </v-app>
</template>

<style scoped>
.error-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; flex-direction: column; padding: 2rem; text-align: center; }
.code { margin-top: 1.25rem; color: rgb(var(--v-theme-primary)); font-size: clamp(3.5rem, 10vw, 5.5rem); font-weight: 800; }
p { margin-top: 0.6rem; color: rgba(var(--v-theme-on-surface), 0.66); }
</style>
