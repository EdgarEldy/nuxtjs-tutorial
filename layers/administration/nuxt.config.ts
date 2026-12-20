// Nuxt merges this local layer into the application and exposes nested composables.
export default defineNuxtConfig({
  imports: { dirs: ['app/composables/**'] },
  routeRules: {
    '/admin/users': { ssr: false },
    '/admin/roles': { ssr: false },
    '/admin/permissions': { ssr: false },
    '/users': { redirect: '/admin/users' },
    '/roles': { redirect: '/admin/roles' },
    '/permissions': { redirect: '/admin/permissions' },
  },
})
