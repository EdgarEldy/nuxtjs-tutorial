<script setup lang="ts">
withDefaults(defineProps<{ message: string; title?: string; retryable?: boolean }>(), {
  title: 'Something went wrong',
  retryable: true,
})
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <v-alert type="error" variant="tonal" rounded="lg" border="start" role="alert">
    <div class="error-content">
      <div>
        <strong>{{ title }}</strong>
        <div>{{ message }}</div>
      </div>
      <v-btn v-if="retryable" variant="outlined" color="error" prepend-icon="mdi-refresh" title="Retry loading" aria-label="Retry loading" @click="emit('retry')">
        Retry
      </v-btn>
    </div>
  </v-alert>
</template>

<style scoped>
.error-content { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
@media (max-width: 600px) {
  .error-content { align-items: flex-start; flex-direction: column; }
}
</style>
