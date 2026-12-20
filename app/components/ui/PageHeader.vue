<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <header class="page-header">
    <div>
      <h1>{{ title }}</h1>
      <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.page-header { display: flex; justify-content: space-between; gap: 1.5rem; margin-bottom: 1.5rem; }
.page-header h1 { font-size: clamp(1.5rem, 3vw, 2rem); font-weight: 700; }
.subtitle { margin-top: 0.4rem; color: rgba(var(--v-theme-on-surface), 0.66); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
@media (max-width: 600px) {
  .page-header { flex-direction: column; }
}
</style>
