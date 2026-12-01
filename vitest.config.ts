import { defineConfig } from 'vitest/config'

// Unit tests model browser-only code; SSR is validated separately against the built server.
export default defineConfig({
  define: {
    'import.meta.client': 'true',
    'import.meta.server': 'false',
  },
  test: {
    include: ['app/**/*.spec.ts', 'layers/**/*.spec.ts'],
  },
})
