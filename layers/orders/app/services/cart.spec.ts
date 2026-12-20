import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCartService } from './cart'

const cart = { id: 1, items: [{ id: 9, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, subtotal: 25 }], total: 25 }

describe('cart service', () => {
  const requests: InternalAxiosRequestConfig[] = []

  beforeEach(() => {
    requests.length = 0
    const adapter: AxiosAdapter = async (request) => {
      requests.push(request)
      return { data: { success: true, data: cart }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
  })

  it('reads the cart through the authenticated client', async () => {
    await useCartService().getCart()
    expect(requests).toMatchObject([{ method: 'get', url: '/cart' }])
  })

  it('adds, updates and removes a cart item through the authenticated client', async () => {
    const service = useCartService()
    await service.addItem({ product_id: 7, quantity: 2 })
    await service.updateItem(9, { quantity: 3 })
    await service.removeItem(9)
    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual([
      'post /cart/items', 'patch /cart/items/9', 'delete /cart/items/9',
    ])
    expect(requests[0]?.data).toEqual(JSON.stringify({ product_id: 7, quantity: 2 }))
    expect(requests[1]?.data).toEqual(JSON.stringify({ quantity: 3 }))
  })

  it('clears the cart without affecting a single item', async () => {
    await useCartService().clear()
    expect(requests).toMatchObject([{ method: 'delete', url: '/cart' }])
  })
})
