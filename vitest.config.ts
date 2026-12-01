import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// Unit tests model browser-only code; SSR is validated separately against the built server.
export default defineConfig({
  plugins: [vue()],
  define: {
    'import.meta.client': 'true',
    'import.meta.server': 'false',
  },
  test: {
    include: ['app/**/*.spec.ts', 'layers/**/*.spec.ts'],
  },
})
