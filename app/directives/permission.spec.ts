// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, h, withDirectives, type App } from 'vue'
import { useAuthStore } from '../stores/auth'
import { permissionDirective } from './permission'

/**
 * Produces a token with the requested permissions.
 * @param permissions - Permissions in the test session.
 * @returns A compact JWT fixture.
 */
function tokenFor(permissions: string[]): string {
  const json = JSON.stringify({ sub: 'alex', jti: 'session', roles: [], permissions, exp: Math.floor(Date.now() / 1000) + 60 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

describe('v-permission', () => {
  let app: App | undefined
  let host: HTMLElement

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    const pinia = createPinia()
    setActivePinia(pinia)
    host = document.createElement('div')
    document.body.appendChild(host)
    app = createApp({
      setup: () => () => h('div', [
        h('span', 'before'),
        withDirectives(h('button', 'read'), [[permissionDirective, 'PRODUCT:READ']]),
        h('span', 'after'),
      ]),
    })
    app.use(pinia)
    app.mount(host)
  })

  afterEach(() => {
    useAuthStore().clearToken()
    app?.unmount()
    host.remove()
  })

  it('hides, restores in place, and hides again as permissions change', () => {
    const store = useAuthStore()
    expect(host.querySelector('button')).toBeNull()
    store.setToken(tokenFor(['PRODUCT:READ']))
    expect(host.querySelector('button')).toBeNull()
    store.verified = true
    const button = host.querySelector('button')
    expect(button).not.toBeNull()
    expect(button?.previousElementSibling?.textContent).toBe('before')
    expect(button?.nextElementSibling?.textContent).toBe('after')
    store.clearToken()
    expect(host.querySelector('button')).toBeNull()
  })
})
