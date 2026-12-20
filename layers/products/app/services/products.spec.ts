import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useProductsService } from './products'

describe('products service', () => {
  const publicRequests: InternalAxiosRequestConfig[] = []
  const privateRequests: InternalAxiosRequestConfig[] = []
  const product = {
    id: 7, product_name: 'Coffee', unit_price: 12.5, description: 'Beans',
    active: true, category_id: 3, category_name: 'Food', images: [],
  }

  beforeEach(() => {
    publicRequests.length = 0
    privateRequests.length = 0
    const publicAdapter: AxiosAdapter = async (request) => {
      publicRequests.push(request)
      return {
        data: { success: true, data: request.url === '/products'
          ? { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
          : product },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    const privateAdapter: AxiosAdapter = async (request) => {
      privateRequests.push(request)
      return { data: { success: true, data: product }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    vi.stubGlobal('useNuxtApp', () => ({
      $api: axios.create({ adapter: privateAdapter }),
      $publicApi: axios.create({ adapter: publicAdapter }),
    }))
  })

  it('reads the product list and detail through the public client with every filter applied', async () => {
    const service = useProductsService()
    await service.getAll({
      page: 1, size: 10, sort: 'productName,asc', categoryId: 3,
      productName: ' Coffee ', minPrice: 1, maxPrice: 20,
    })
    await service.getById(7)
    expect(publicRequests.map(request => `${request.method} ${request.url}`)).toEqual(['get /products', 'get /products/7'])
    expect(publicRequests[0]?.params).toEqual({
      page: 1, size: 10, sort: 'productName,asc', categoryId: 3,
      productName: 'Coffee', minPrice: 1, maxPrice: 20,
    })
    expect(privateRequests).toHaveLength(0)
  })

  it('omits empty, zero and invalid optional filters while preserving page zero', async () => {
    await useProductsService().getAll({ page: 0, size: 10, sort: ' ', productName: ' ', categoryId: 0, minPrice: 0, maxPrice: Number.NaN })
    expect(publicRequests[0]?.params).toEqual({ page: 0, size: 10 })
  })

  it('creates, updates and deletes a product through the authenticated client', async () => {
    const service = useProductsService()
    const request = { category_id: 3, product_name: 'Coffee', unit_price: 12.5, description: 'Beans' }
    await service.create(request)
    await service.update(7, request)
    await service.delete(7)
    expect(privateRequests.map(request_ => `${request_.method} ${request_.url}`)).toEqual([
      'post /products', 'put /products/7', 'delete /products/7',
    ])
    expect(privateRequests[0]?.data).toEqual(JSON.stringify(request))
    expect(publicRequests).toHaveLength(0)
  })
})
