// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { mapApiError } from '../../../../app/utils/errorMapper'
import { useAuthService } from './auth'

const server = setupServer()

describe('authentication service', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterEach(() => { server.resetHandlers(); vi.unstubAllGlobals() })
  afterAll(() => server.close())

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

  it('handles actual HTTP errors from public login, registration, activation and reset', async () => {
    server.use(
      http.post('http://localhost/api/v1/auth/login', () => HttpResponse.json({ detail: 'Invalid credentials' }, { status: 401 })),
      http.post('http://localhost/api/v1/auth/register', () => HttpResponse.json({ detail: 'Already used', fieldErrors: { email: 'Unavailable' } }, { status: 422 })),
      http.post('http://localhost/api/v1/auth/activate-account', () => HttpResponse.json({ detail: 'Code expired' }, { status: 400 })),
      http.post('http://localhost/api/v1/auth/reset-password', () => HttpResponse.json({ detail: 'Token expired' }, { status: 400 })),
    )
    const api = axios.create({ baseURL: 'http://localhost/api/v1', adapter: 'http' })
    const publicApi = axios.create({ baseURL: 'http://localhost/api/v1', adapter: 'http' })
    publicApi.interceptors.response.use(undefined, failure => Promise.reject(mapApiError(failure)))
    vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi }))
    const service = useAuthService()
    await expect(service.login({ email: 'alex@example.com', password: 'secret' })).rejects.toMatchObject({ kind: 'UNAUTHENTICATED', status: 401 })
    await expect(service.register({ first_name: 'Alex', last_name: 'Lee', username: 'alex', email: 'alex@example.com', password: 'secret', confirm_password: 'secret' })).rejects.toMatchObject({ kind: 'BUSINESS_RULE', status: 422, fieldErrors: { email: 'Unavailable' } })
    await expect(service.activateAccount({ email: 'alex@example.com', activation_code: '012345' })).rejects.toMatchObject({ kind: 'VALIDATION', status: 400 })
    await expect(service.resetPassword('expired', { new_password: 'secret', confirm_password: 'secret' })).rejects.toMatchObject({ kind: 'VALIDATION', status: 400 })
  })
})
