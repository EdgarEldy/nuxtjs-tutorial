// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../../../../app/directives/role'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import Profile from './profile.vue'

const user = { id: 12, first_name: 'Alex', last_name: 'Lee', username: 'alex', email: 'alex@example.com', enabled: true, account_locked: false, roles: [] }
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []

/**
 * Produces a valid token with explicit access claims.
 * @param jti - Session identifier.
 * @param roles - Roles in the token.
 * @returns A compact unsigned token fixture.
 */
function token(jti: string, roles: string[]): string {
  const payload = btoa(JSON.stringify({ sub: 'alex', jti, roles, permissions: ['PRODUCT:READ'], exp: Math.floor(Date.now() / 1000) + 3600 }))
  return `h.${payload.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Renders the profile with a verified test session and a private query cache.
 * @param roles - Roles to grant to the session.
 * @returns The rendered view, store and query client.
 */
function setup(roles: string[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.setToken(token('first', roles))
  auth.verified = true
  const adapter: AxiosAdapter = (request) => { requests.push(request); return handler(request) }
  const api = axios.create({ adapter })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: axios.create({ adapter }) }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const view = render(Profile, { global: {
    plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
    directives: { role: roleDirective },
  } })
  return { view, auth, client }
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  requests.length = 0
  handler = async request => ({ data: { success: true, data: user }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('definePageMeta', () => {})
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('protected profile', () => {
  it.each([{ roles: ['ADMIN'] }, { roles: [] as string[] }])('shows JWT claims and gates editing for roles $roles', async ({ roles }) => {
    const { view } = setup(roles)
    await view.findByText('Alex Lee')
    expect(view.getByText('PRODUCT:READ')).toBeTruthy()
    expect(Boolean(view.queryByRole('button', { name: 'Edit' }))).toBe(roles.includes('ADMIN'))
  })

  it('keeps the editor open for business errors and submits the documented fields', async () => {
    handler = async (request) => {
      if (request.method === 'put') throw new AppError('BUSINESS_RULE', 422, 'Email already used', { email: 'Unavailable' })
      return { data: { data: user }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    const { view } = setup(['ADMIN'])
    await view.findByText('Alex Lee')
    await fireEvent.click(view.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.update(within(dialog).getByLabelText('Email'), 'new@example.com')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await within(dialog).findByText('Email already used')
    await within(dialog).findByText('Unavailable')
    const update = requests.find(request => request.method === 'put')
    expect(update?.url).toBe('/users/12')
    expect(JSON.parse(String(update?.data))).toEqual({ username: 'alex', email: 'new@example.com' })
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('does not fetch unverified sessions and discards late updates after replacement', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => {
      if (request.method === 'put') {
        await pending
        return { data: { data: { ...user, username: 'old-update' } }, status: 200, statusText: 'OK', headers: {}, config: request }
      }
      return { data: { data: user }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    const { view, auth, client } = setup(['ADMIN'])
    await view.findByText('Alex Lee')
    await fireEvent.click(view.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(requests.some(request => request.method === 'put')).toBe(true))
    const callsBeforeReplacement = requests.length
    auth.setToken(token('second', ['ADMIN']))
    await waitFor(() => expect(view.queryByText('Alex Lee')).toBeNull())
    expect(requests).toHaveLength(callsBeforeReplacement)
    release?.()
    await waitFor(() => expect(client.isMutating()).toBe(0))
    expect(client.getQueryData(['auth', 'me', 'second', auth.sessionRevision])).toBeUndefined()
    auth.verified = true
    await view.findByText('Alex Lee')
    expect(client.getQueryData(['auth', 'me', 'second', auth.sessionRevision])).toMatchObject({ username: 'alex' })
  })
})
