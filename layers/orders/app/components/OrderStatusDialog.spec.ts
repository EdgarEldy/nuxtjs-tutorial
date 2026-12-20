// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { fireEvent, screen } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../../../../app/directives/role'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import OrderStatusDialog from './OrderStatusDialog.vue'
import type { OrderResponse } from '../types/orders'

const order: OrderResponse = {
  id: 5, order_number: 'ORD-5', status: 'PENDING', customer: null, product: null, quantity: 2, total_amount: 25, items: [],
}
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []
let wrapper: VueWrapper | undefined

/**
 * Produces a token carrying the given roles.
 * @param roles - Roles to embed in the fixture.
 * @returns A compact unsigned token.
 */
function token(roles: string[]): string {
  const json = JSON.stringify({ sub: 'alex', jti: 'session', roles, permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Mounts the dialog behind a fresh Pinia store and query client, with an ADMIN session active.
 * @returns The mounted wrapper.
 */
function setup() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.setToken(token(['ADMIN']))
  auth.verified = true
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const api = axios.create({ adapter: async (request) => { requests.push(request); return handler(request) } })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api }))
  wrapper = mount(OrderStatusDialog, {
    props: { modelValue: true, order },
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
      directives: { role: roleDirective },
    },
  })
  return wrapper
}

beforeEach(() => {
  requests.length = 0
  handler = async request => ({ data: { success: true, data: { ...order, status: 'CONFIRMED' } }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('order status dialog', () => {
  it('starts with the order current status selected', async () => {
    setup()
    const dialog = await screen.findByRole('dialog')
    const select = wrapper?.findAllComponents({ name: 'VSelect' }).find(component => component.props('label') === 'Status')
    expect(select?.props('modelValue')).toBe('PENDING')
    expect(dialog).toBeTruthy()
  })

  it('submits the chosen status and closes the dialog on success', async () => {
    setup()
    await screen.findByRole('dialog')
    const select = wrapper?.findAllComponents({ name: 'VSelect' }).find(component => component.props('label') === 'Status')
    await select?.vm.$emit('update:modelValue', 'CONFIRMED')
    await fireEvent.click(screen.getByRole('button', { name: 'Save status' }))
    await vi.waitFor(() => expect(requests.some(request => request.method === 'patch' && request.url === '/orders/5/status')).toBe(true))
    expect(requests.find(request => request.method === 'patch')?.data).toEqual(JSON.stringify({ status: 'CONFIRMED' }))
    await vi.waitFor(() => expect(wrapper?.emitted('update:modelValue')?.at(-1)).toEqual([false]))
  })

  it('emits not-found and closes when the order has disappeared', async () => {
    handler = async () => { throw new AppError('NOT_FOUND', 404, 'Order no longer exists') }
    setup()
    await screen.findByRole('dialog')
    await fireEvent.click(screen.getByRole('button', { name: 'Save status' }))
    await vi.waitFor(() => expect(wrapper?.emitted('not-found')).toBeTruthy())
    expect(wrapper?.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })

  it('keeps the dialog open and offers a reload on a 409 conflict', async () => {
    handler = async () => { throw new AppError('CONFLICT', 409, 'Order changed elsewhere') }
    setup()
    await screen.findByRole('dialog')
    await fireEvent.click(screen.getByRole('button', { name: 'Save status' }))
    await screen.findByText('Order changed elsewhere')
    const reload = screen.getByRole('button', { name: 'Reload order' })
    handler = async request => ({ data: { success: true, data: { ...order, status: 'CANCELLED' } }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(reload)
    await vi.waitFor(() => {
      const select = wrapper?.findAllComponents({ name: 'VSelect' }).find(component => component.props('label') === 'Status')
      expect(select?.props('modelValue')).toBe('CANCELLED')
    })
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
