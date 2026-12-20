<script setup lang="ts">
// Script setup macros expose typed props and events without a component options object.
defineProps<{ visible: boolean; label: string }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <v-btn
    type="button"
    variant="text"
    size="small"
    :icon="visible ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
    :aria-label="`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`"
    @click.stop="$emit('toggle')"
  />
</template>
