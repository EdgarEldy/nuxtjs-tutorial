import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useUsersService } from './users'

describe('administrative users service', () => {
  const requests: InternalAxiosRequestConfig[] = []
  let handler: AxiosAdapter

  beforeEach(() => {
    requests.length = 0
    handler = async request => ({
      data: { success: true, data: request.method === 'get' ? { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } : { id: 12 } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: request,
    })
    const adapter: AxiosAdapter = (request) => {
      requests.push(request)
      return handler(request)
    }
    vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
  })

  it('uses server pagination and omits an empty sort', async () => {
    const service = useUsersService()
    await service.getAll({ page: 2, size: 25, sort: '' })
    expect(requests[0]?.params).toEqual({ page: 2, size: 25 })
  })

  it('preserves lock, unlock and delete paths', async () => {
    const service = useUsersService()
    await service.lock(12)
    await service.unlock(12)
    await service.delete(12)
    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual([
      'patch /users/12/lock',
      'patch /users/12/unlock',
      'delete /users/12',
    ])
  })

  it('patches only the supplied role add and remove IDs', async () => {
    const service = useUsersService()
    await service.updateRoles(12, { add: [3], remove: [4] })
    expect(requests[0]?.url).toBe('/users/12/roles')
    expect(JSON.parse(String(requests[0]?.data))).toEqual({ add: [3], remove: [4] })
  })
})
