// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../directives/role'
import { useAuthStore } from '../stores/auth'
import DefaultLayout from './default.vue'

/**
 * Produces an administrator JWT fixture.
 * @returns A compact token with an ADMIN claim.
 */
function adminToken(): string {
  const json = JSON.stringify({ sub: 'alex', jti: 'admin', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 60 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

describe('default layout', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
    vi.stubGlobal('useRoute', () => ({ path: '/' }))
    vi.stubGlobal('useAuth', () => ({ logout: vi.fn() }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the shared shell and reacts to the ADMIN role', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    render(DefaultLayout, {
      slots: { default: '<h1>Page content</h1>' },
      global: {
        plugins: [pinia, createVuetify({ components })],
        directives: { role: roleDirective },
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        },
      },
    })
    expect(screen.getByText('ShopAdmin')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Page content' })).toBeTruthy()
    expect(screen.getByText('Categories')).toBeTruthy()
    expect(screen.queryByText('Administration')).toBeNull()
    useAuthStore().setToken(adminToken())
    expect(screen.queryByText('Administration')).toBeNull()
    useAuthStore().verified = true
    expect(screen.getByText('Administration')).toBeTruthy()
    useAuthStore().clearToken()
  })
})
