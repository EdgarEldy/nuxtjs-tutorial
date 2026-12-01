// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAuthService } from './auth'

describe('authentication service', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('uses the documented clients, paths, bodies and response envelopes', async () => {
    const requests: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = async (config) => {
      requests.push(config)
      return { data: { success: true, data: { id: 12, access_token: 'access' } }, status: 200, statusText: 'OK', headers: {}, config }
    }
    const api = axios.create({ adapter, headers: { Authorization: 'Bearer session' } })
    const publicApi = axios.create({ adapter })
    vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi }))
    const service = useAuthService()
    const registration = { first_name: 'Alex', last_name: 'Lee', username: 'alex', email: 'alex@example.com', password: 'secret', confirm_password: 'secret' }
    const passwords = { new_password: 'secret', confirm_password: 'secret' }
    expect(await service.login({ email: registration.email, password: registration.password })).toMatchObject({ access_token: 'access' })
    expect(await service.register(registration)).toMatchObject({ id: 12 })
    expect(await service.activateAccount({ email: registration.email, activation_code: '012345' })).toMatchObject({ id: 12 })
    await service.forgotPassword({ email: registration.email })
    await service.resetPassword('reset+token', passwords)
    expect(await service.me()).toMatchObject({ id: 12 })
    expect(await service.updateProfile(12, { username: 'new' })).toMatchObject({ id: 12 })
    await service.logout()

    expect(requests.map(request => `${request.method} ${request.url}`)).toEqual([
      'post /auth/login', 'post /auth/register', 'post /auth/activate-account',
      'post /auth/forgot-password', 'post /auth/reset-password', 'get /auth/me',
      'put /users/12', 'post /auth/logout',
    ])
    for (const request of requests.slice(0, 5)) expect(request.headers.get('Authorization')).toBeUndefined()
    for (const request of requests.slice(5)) expect(request.headers.get('Authorization')).toBe('Bearer session')
    expect(JSON.parse(String(requests[1]?.data))).toEqual(registration)
    expect(JSON.parse(String(requests[2]?.data))).toEqual({ email: registration.email, activation_code: '012345' })
    expect(requests[4]?.params).toEqual({ token: 'reset+token' })
    expect(JSON.parse(String(requests[4]?.data))).toEqual(passwords)
    expect(requests[5]?.timeout).toBe(10_000)
    expect(requests[7]?.timeout).toBe(10_000)
  })

  it('propagates normalized errors without changing them into success', async () => {
    const failure = { kind: 'BUSINESS_RULE', status: 422, fieldErrors: { email: 'Already used' } }
    const api = axios.create()
    const publicApi = axios.create({ adapter: async () => { throw failure } })
    vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi }))
    const service = useAuthService()
    await expect(service.register({ first_name: 'Alex', last_name: 'Lee', username: 'alex', email: 'alex@example.com', password: 'secret', confirm_password: 'secret' })).rejects.toBe(failure)
  })
})
