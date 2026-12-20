<script setup lang="ts">
withDefaults(defineProps<{ title?: string; description?: string; icon?: string }>(), {
  title: 'Nothing here yet',
  description: 'There are no items to display.',
  icon: 'mdi-inbox-outline',
})
</script>

<template>
  <v-card class="empty-state" variant="outlined" rounded="lg">
    <v-icon :icon="icon" color="primary" size="40" />
    <h2 class="mt-3">{{ title }}</h2>
    <p class="mt-2">{{ description }}</p>
    <div v-if="$slots.actions" class="mt-5">
      <slot name="actions" />
    </div>
  </v-card>
</template>

<style scoped>
.empty-state {
  display: flex;
  min-height: 15rem;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 2rem;
  text-align: center;
  background: rgba(var(--v-theme-surface), 0.72);
}
</style>
