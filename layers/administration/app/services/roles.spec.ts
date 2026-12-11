import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useRolesService } from './roles'

describe('administrative roles service', () => {
  const requests: InternalAxiosRequestConfig[] = []

  beforeEach(() => {
    requests.length = 0
    const adapter: AxiosAdapter = async (request) => {
      requests.push(request)
      return {
        data: { success: true, data: request.method === 'get'
          ? { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
          : { id: 7, role_name: 'ADMIN', permissions: [] } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: request,
      }
    }
    vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
  })

  it('loads role pages with documented pagination', async () => {
    await useRolesService().getAll({ page: 1, size: 1000, sort: 'role_name,asc' })
    expect(requests[0]?.params).toEqual({ page: 1, size: 1000, sort: 'role_name,asc' })
  })

  it('creates and updates role names', async () => {
    const service = useRolesService()
    await service.create({ role_name: 'ADMIN' })
    await service.update(7, { role_name: 'EDITOR' })
    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual(['post /roles', 'put /roles/7'])
  })

  it('patches only permission IDs added or removed', async () => {
    await useRolesService().updatePermissions(7, { add: [2], remove: [5] })
    expect(requests[0]?.url).toBe('/roles/7/permissions')
    expect(JSON.parse(String(requests[0]?.data))).toEqual({ add: [2], remove: [5] })
  })
})
