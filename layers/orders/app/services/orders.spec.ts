import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOrdersService } from './orders'

const order = {
  id: 5, order_number: 'ORD-5', status: 'PENDING',
  customer: { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St' },
  product: { id: 7, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 1, category_name: 'Food', images: [] },
  quantity: 2, total_amount: 25,
  items: [{ id: 1, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, subtotal: 25 }],
}
const orderPage = { content: [order], page: 0, size: 10, totalElements: 1, totalPages: 1 }

describe('orders service', () => {
  const requests: InternalAxiosRequestConfig[] = []

  beforeEach(() => {
    requests.length = 0
    const adapter: AxiosAdapter = async (request) => {
      requests.push(request)
      return {
        data: { success: true, data: request.url === '/orders' && request.method === 'get' ? orderPage : order },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
  })

  it('reads the order list and detail through the authenticated client', async () => {
    const service = useOrdersService()
    await service.getAll({ page: 1, size: 10, sort: 'orderNumber,asc' })
    await service.getById(5)
    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual(['get /orders', 'get /orders/5'])
    expect(requests[0]?.params).toEqual({ page: 1, size: 10, sort: 'orderNumber,asc' })
  })

  it('omits the sort parameter when none is requested', async () => {
    await useOrdersService().getAll({ page: 0, size: 10 })
    expect(requests[0]?.params).toEqual({ page: 0, size: 10 })
  })

  it('checks out the cart with no request body', async () => {
    await useOrdersService().checkout()
    expect(requests).toMatchObject([{ method: 'post', url: '/orders' }])
    expect(requests[0]?.data).toBeUndefined()
  })

  it('replaces an order directly, without going through the cart', async () => {
    await useOrdersService().update(5, { customer_id: 3, product_id: 7, quantity: 2 })
    expect(requests).toMatchObject([{ method: 'put', url: '/orders/5' }])
    expect(requests[0]?.data).toEqual(JSON.stringify({ customer_id: 3, product_id: 7, quantity: 2 }))
  })

  it('requests a status transition', async () => {
    await useOrdersService().updateStatus(5, { status: 'CONFIRMED' })
    expect(requests).toMatchObject([{ method: 'patch', url: '/orders/5/status' }])
    expect(requests[0]?.data).toEqual(JSON.stringify({ status: 'CONFIRMED' }))
  })

  it('deletes an order through the authenticated client', async () => {
    await useOrdersService().delete(5)
    expect(requests).toMatchObject([{ method: 'delete', url: '/orders/5' }])
  })
})
