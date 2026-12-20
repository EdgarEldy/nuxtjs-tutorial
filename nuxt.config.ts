// Nuxt merges this configuration into the application and its local layers.
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  typescript: { strict: true },
  modules: ['@pinia/nuxt'],
  // Extending the layer registers its file-based routes and auto-imports.
  extends: ['./layers/auth', './layers/administration', './layers/categories', './layers/products', './layers/customers', './layers/orders'],
  // Only runtimeConfig.public is serialized to the browser payload.
  runtimeConfig: {
    apiBaseUrl: 'http://localhost:8080/api/v1',
    public: {
      apiBaseUrl: '/api/v1',
    },
  },
  // Vite forwards browser requests without exposing the private server URL.
  vite: {
    server: {
      proxy: {
        '/api/v1': {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
    // Bundling Vuetify into the server chunk lets Vite strip its CSS imports; leaving it
    // external makes Nitro copy raw .css files that Node's ESM loader cannot import.
    ssr: { noExternal: ['vuetify'] },
  },
  // Nitro chooses rendering per incoming URL; client middleware still guards navigation.
  routeRules: {
    '/**': { ssr: false },
    '/categories': { ssr: true },
    '/categories/**': { ssr: true },
    '/products': { ssr: true },
    '/products/**': { ssr: true },
  },
})
