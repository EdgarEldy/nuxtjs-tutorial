import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCategoriesService } from './categories'

describe('categories service', () => {
  const publicRequests: InternalAxiosRequestConfig[] = []
  const privateRequests: InternalAxiosRequestConfig[] = []

  beforeEach(() => {
    publicRequests.length = 0
    privateRequests.length = 0
    const publicAdapter: AxiosAdapter = async (request) => {
      publicRequests.push(request)
      return {
        data: { success: true, data: request.url === '/categories'
          ? { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
          : { id: 3, category_name: 'Books', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', products: [] } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    const privateAdapter: AxiosAdapter = async (request) => {
      privateRequests.push(request)
      return {
        data: { success: true, data: { id: 3, category_name: 'Books', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', products: [] } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    vi.stubGlobal('useNuxtApp', () => ({
      $api: axios.create({ adapter: privateAdapter }),
      $publicApi: axios.create({ adapter: publicAdapter }),
    }))
  })

  it('reads the category list and detail through the public client', async () => {
    const service = useCategoriesService()
    await service.getAll({ page: 1, size: 10, sort: 'category_name,asc' })
    await service.getById(3)
    expect(publicRequests.map(request => `${request.method} ${request.url}`)).toEqual(['get /categories', 'get /categories/3'])
    expect(publicRequests[0]?.params).toEqual({ page: 1, size: 10, sort: 'category_name,asc' })
    expect(privateRequests).toHaveLength(0)
  })

  it('omits the sort parameter when none is requested', async () => {
    await useCategoriesService().getAll({ page: 0, size: 10 })
    expect(publicRequests[0]?.params).toEqual({ page: 0, size: 10 })
  })

  it('creates, updates and deletes a category through the authenticated client', async () => {
    const service = useCategoriesService()
    await service.create({ category_name: 'Books' })
    await service.update(3, { category_name: 'Literature' })
    await service.delete(3)
    expect(privateRequests.map(request => `${request.method} ${request.url}`)).toEqual([
      'post /categories', 'put /categories/3', 'delete /categories/3',
    ])
    expect(publicRequests).toHaveLength(0)
  })
})
