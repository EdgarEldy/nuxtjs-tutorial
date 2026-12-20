import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCustomersService } from './customers'

const customer = { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St', products: [], total: 0 }
const orderPage = { content: [{ id: 9, order_number: 'ORD-9', status: 'PENDING', quantity: 1, total_amount: 12.5, items: [] }], page: 0, size: 10, totalElements: 1, totalPages: 1 }

describe('customers service', () => {
  const requests: InternalAxiosRequestConfig[] = []

  beforeEach(() => {
    requests.length = 0
    const adapter: AxiosAdapter = async (request) => {
      requests.push(request)
      return {
        data: { success: true, data: request.url?.endsWith('/orders')
          ? orderPage
          : request.url === '/customers'
            ? { content: [customer], page: 0, size: 10, totalElements: 1, totalPages: 1 }
            : customer },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
  })

  it('reads the customer list and detail through the authenticated client', async () => {
    const service = useCustomersService()
    await service.getAll({ page: 1, size: 10, sort: 'last_name,asc', search: 'Lee' })
    await service.getById(3)
    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual(['get /customers', 'get /customers/3'])
    expect(requests[0]?.params).toEqual({ page: 1, size: 10, sort: 'last_name,asc', search: 'Lee' })
  })

  it('omits the sort and search parameters when none is requested or the search is blank', async () => {
    await useCustomersService().getAll({ page: 0, size: 10, search: '   ' })
    expect(requests[0]?.params).toEqual({ page: 0, size: 10 })
  })

  it('reads a customer order history page', async () => {
    await useCustomersService().getOrders(3, { page: 0, size: 10 })
    expect(requests[0]).toMatchObject({ method: 'get', url: '/customers/3/orders' })
    expect(requests[0]?.params).toEqual({ page: 0, size: 10 })
  })

  it('creates, updates and deletes a customer through the authenticated client', async () => {
    const service = useCustomersService()
    await service.create({ first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St' })
    await service.update(3, { first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St' })
    await service.delete(3)
    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual([
      'post /customers', 'put /customers/3', 'delete /customers/3',
    ])
  })
})
