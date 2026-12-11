<script setup lang="ts">
withDefaults(defineProps<{
  modelValue: boolean
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  loading?: boolean
  confirmColor?: 'primary' | 'error'
}>(), {
  confirmText: 'Confirm',
  cancelText: 'Cancel',
  loading: false,
  confirmColor: 'primary',
})
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; confirm: [] }>()
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    :aria-label="title"
    :persistent="loading"
    max-width="480"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title>{{ title }}</v-card-title>
      <v-card-text><slot>{{ message }}</slot></v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="outlined" :disabled="loading" :title="`Cancel ${title.toLowerCase()}`" :aria-label="`Cancel ${title.toLowerCase()}`" @click="emit('update:modelValue', false)">
          {{ cancelText }}
        </v-btn>
        <v-btn :color="confirmColor" :loading="loading" :disabled="loading" :title="`${confirmText} ${title.toLowerCase()}`" :aria-label="`${confirmText} ${title.toLowerCase()}`" @click="emit('confirm')">
          {{ confirmText }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
