<script setup lang="ts">
withDefaults(defineProps<{ label?: string }>(), { label: 'Loading' })
</script>

<template>
  <div class="loading-spinner" role="status" aria-live="polite">
    <v-progress-circular indeterminate color="primary" size="32" />
    <span>{{ label }}</span>
  </div>
</template>

<style scoped>
.loading-spinner {
  display: flex;
  min-height: 7rem;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
</style>
