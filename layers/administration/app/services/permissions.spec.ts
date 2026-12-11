import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePermissionsService } from './permissions'

describe('administrative permissions service', () => {
  const requests: InternalAxiosRequestConfig[] = []

  beforeEach(() => {
    requests.length = 0
    const adapter: AxiosAdapter = async (request) => {
      requests.push(request)
      return {
        data: { success: true, data: request.method === 'get'
          ? { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
          : { id: 9, resource: 'PRODUCT', action: 'WRITE' } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
  })

  it('loads paginated permissions and creates a permission', async () => {
    const service = usePermissionsService()
    await service.getAll({ page: 0, size: 1000 })
    await service.create({ resource: 'PRODUCT', action: 'WRITE' })
    expect(requests[0]?.params).toEqual({ page: 0, size: 1000 })
    expect(JSON.parse(String(requests[1]?.data))).toEqual({ resource: 'PRODUCT', action: 'WRITE' })
  })

  it('deletes through the authenticated permission path', async () => {
    await usePermissionsService().delete(9)
    expect(requests[0]?.method).toBe('delete')
    expect(requests[0]?.url).toBe('/permissions/9')
  })
})
