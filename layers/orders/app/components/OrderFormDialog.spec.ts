// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { fireEvent, screen, within } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../../../../app/directives/role'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import OrderFormDialog from './OrderFormDialog.vue'
import type { OrderResponse } from '../types/orders'

const product = { id: 7, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 1, category_name: 'Food', images: [] }
const productPage = { content: [product], page: 0, size: 100, totalElements: 1, totalPages: 1 }
const customer = { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St', products: [], total: 0 }
const customerPage = { content: [customer], page: 0, size: 100, totalElements: 1, totalPages: 1 }
const emptyCart = { id: 1, items: [], total: 0 }
const filledCart = { id: 1, items: [{ id: 9, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, subtotal: 25 }], total: 25 }
const savedOrder = { id: 5, order_number: 'ORD-5', status: 'PENDING', customer: null, product, quantity: 2, total_amount: 25, items: [] }
const editableOrder: OrderResponse = {
  id: 5, order_number: 'ORD-5', status: 'PENDING', customer, product, quantity: 2, total_amount: 25, items: [],
}
const orderWithoutAssociations: OrderResponse = {
  id: 6, order_number: 'ORD-6', status: 'PENDING', customer: null, product: null, quantity: 1, total_amount: 12.5,
  items: [{ id: 1, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 1, subtotal: 12.5 }],
}
let publicHandler: AxiosAdapter
let privateHandler: AxiosAdapter
const privateRequests: InternalAxiosRequestConfig[] = []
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
 * @param order - The order to edit, or null to open the cart-and-checkout flow.
 * @returns The mounted wrapper.
 */
function setup(order: OrderResponse | null = null) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.setToken(token(['ADMIN']))
  auth.verified = true
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const publicApi = axios.create({ adapter: async request => publicHandler(request) })
  const api = axios.create({ adapter: async (request) => { privateRequests.push(request); return privateHandler(request) } })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi }))
  wrapper = mount(OrderFormDialog, {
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
  privateRequests.length = 0
  publicHandler = async request => ({ data: { success: true, data: productPage }, status: 200, statusText: 'OK', headers: {}, config: request })
  privateHandler = async (request) => {
    if (request.url === '/cart') return { data: { success: true, data: emptyCart }, status: 200, statusText: 'OK', headers: {}, config: request }
    if (request.url === '/customers') return { data: { success: true, data: customerPage }, status: 200, statusText: 'OK', headers: {}, config: request }
    return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('order form dialog -- create and checkout', () => {
  it('adds the selected product to the cart and shows it as part of the loaded cart', async () => {
    setup(null)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Your cart is empty.')
    privateHandler = async (request) => {
      if (request.method === 'post' && request.url === '/cart/items') return { data: { success: true, data: filledCart }, status: 200, statusText: 'OK', headers: {}, config: request }
      if (request.url === '/cart') return { data: { success: true, data: filledCart }, status: 200, statusText: 'OK', headers: {}, config: request }
      return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    await fireEvent.update(within(dialog).getByLabelText('Quantity'), '2')
    // jsdom does not support the Vuetify overlay measurements needed to open the menu by clicking;
    // the underlying v-model update is simulated directly instead.
    const productSelect = wrapper?.findAllComponents({ name: 'VSelect' }).find(component => component.props('label') === 'Product')
    await productSelect?.vm.$emit('update:modelValue', product.id)
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Add to cart' }))
    await within(dialog).findByText('Estimated total: $25.00')
    expect(privateRequests.some(request => request.method === 'post' && request.url === '/cart/items')).toBe(true)
  })

  it('requires a product before adding to the cart', async () => {
    setup(null)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Your cart is empty.')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Add to cart' }))
    await within(dialog).findByText('Please select an option')
    expect(privateRequests.some(request => request.method === 'post')).toBe(false)
  })

  it('checks out a loaded cart and shows the server-authoritative total', async () => {
    privateHandler = async (request) => {
      if (request.url === '/cart') return { data: { success: true, data: filledCart }, status: 200, statusText: 'OK', headers: {}, config: request }
      if (request.method === 'post' && request.url === '/orders') return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
      return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    setup(null)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Estimated total: $25.00')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Checkout' }))
    await within(dialog).findByText('Order ORD-5 saved. Total: $25.00')
  })

  it('disables checkout while the cart is empty', async () => {
    setup(null)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Your cart is empty.')
    const checkoutButton = within(dialog).getByRole('button', { name: 'Checkout' }) as HTMLButtonElement
    expect(checkoutButton.disabled).toBe(true)
  })

  it('clears the cart on request', async () => {
    let cleared = false
    privateHandler = async (request) => {
      if (request.url === '/cart' && request.method === 'get') {
        return { data: { success: true, data: cleared ? emptyCart : filledCart }, status: 200, statusText: 'OK', headers: {}, config: request }
      }
      if (request.method === 'delete' && request.url === '/cart') {
        cleared = true
        return { data: { success: true, data: emptyCart }, status: 200, statusText: 'OK', headers: {}, config: request }
      }
      return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    setup(null)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Estimated total: $25.00')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Clear cart' }))
    await within(dialog).findByText('Your cart is empty.')
  })
})

describe('order form dialog -- direct admin edit', () => {
  it('pre-fills the quantity but leaves a missing customer unselected', async () => {
    setup(orderWithoutAssociations)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByLabelText('Customer')
    const quantityField = within(dialog).getByLabelText('Quantity') as HTMLInputElement
    expect(quantityField.value).toBe('1')
  })

  it('requires a customer to be selected before saving an order missing its association', async () => {
    setup(orderWithoutAssociations)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByLabelText('Quantity')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save order' }))
    await within(dialog).findByText('Please select an option')
    expect(privateRequests.some(request => request.method === 'put')).toBe(false)
  })

  it('emits not-found and closes when the edited order has disappeared', async () => {
    privateHandler = async (request) => {
      if (request.url === '/customers') return { data: { success: true, data: customerPage }, status: 200, statusText: 'OK', headers: {}, config: request }
      if (request.method === 'put') throw new AppError('NOT_FOUND', 404, 'Order no longer exists')
      return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    setup(editableOrder)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByLabelText('Customer')
    await fireEvent.update(within(dialog).getByLabelText('Quantity'), '3')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save order' }))
    await vi.waitFor(() => expect(wrapper?.emitted('not-found')).toBeTruthy())
    expect(wrapper?.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })

  it('keeps the dialog open and offers a reload on a 409 conflict', async () => {
    privateHandler = async (request) => {
      if (request.url === '/customers') return { data: { success: true, data: customerPage }, status: 200, statusText: 'OK', headers: {}, config: request }
      if (request.method === 'put') throw new AppError('CONFLICT', 409, 'Order changed elsewhere')
      return { data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    setup(editableOrder)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByLabelText('Customer')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save order' }))
    await within(dialog).findByText('Order changed elsewhere')
    const reload = within(dialog).getByRole('button', { name: 'Reload order' })
    privateHandler = async request => ({ data: { success: true, data: savedOrder }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(reload)
    await within(dialog).findByLabelText('Quantity')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
