// Nuxt merges this local layer into the application when it is extended.
export default defineNuxtConfig({
  // Nested composables are made available through Nuxt's generated imports.
  imports: { dirs: ['app/composables/**'] },
})
