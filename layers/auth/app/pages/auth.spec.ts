// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { useAuthStore } from '../../../../app/stores/auth'
import { AppError } from '../../../../app/types/api'
import Login from './login.vue'
import Register from './register.vue'
import Activate from './activate-account.vue'
import Forgot from './forgot-password.vue'
import Reset from './reset-password.vue'

const navigate = vi.fn()
const verify = vi.fn()
let query: Record<string, string> = {}
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []

/**
 * Renders one auth page with request-local test clients and query state.
 * @param page - The page component under test.
 * @returns The rendered view.
 */
function setup(page: typeof Login) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const adapter: AxiosAdapter = (request) => {
    requests.push(request)
    return handler(request)
  }
  const api = axios.create({ adapter })
  const publicApi = axios.create({ adapter })
  const session = { verify }
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi, $session: session }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(page, { global: {
    plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
    stubs: { NuxtLink: { template: '<a><slot /></a>' } },
  } })
}

/**
 * Creates a valid token with a stable session identifier.
 * @param jti - Identifier distinguishing the current session.
 * @returns An unsigned JWT fixture.
 */
function token(jti: string): string {
  const payload = btoa(JSON.stringify({ sub: 'alex', jti, roles: [], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }))
  return `h.${payload.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Returns a successful response through the test adapter.
 * @param request - The dispatched request.
 * @returns An Axios response with the API envelope.
 */
const success: AxiosAdapter = async request => ({
  data: { success: true, data: { access_token: token('new'), id: 1 } }, status: 200, statusText: 'OK', headers: {}, config: request,
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  requests.length = 0
  query = {}
  handler = success
  navigate.mockReset()
  verify.mockReset()
  verify.mockImplementation(async () => { useAuthStore().verified = true; return true })
  vi.stubGlobal('definePageMeta', () => {})
  vi.stubGlobal('useRoute', () => ({ query }))
  vi.stubGlobal('navigateTo', navigate)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('authentication pages', () => {
  it('reveals only the requested registration password without submitting', async () => {
    const view = setup(Register)
    const password = view.getByLabelText('Password', { exact: true })
    const confirmation = view.getByLabelText('Confirm password')
    await fireEvent.update(password, 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Show password' }))
    expect(password.getAttribute('type')).toBe('text')
    expect(confirmation.getAttribute('type')).toBe('password')
    expect((password as HTMLInputElement).value).toBe('secret')
    expect(requests).toHaveLength(0)
    await fireEvent.click(view.getByRole('button', { name: 'Hide password' }))
    expect(password.getAttribute('type')).toBe('password')
  })

  it('keeps a login 401 inline without clearing an existing session or navigating', async () => {
    query = { returnUrl: '/profile?tab=details' }
    handler = async () => { throw new AppError('UNAUTHENTICATED', 401, 'Invalid credentials') }
    const view = setup(Login)
    const auth = useAuthStore()
    auth.setToken(token('previous'))
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
    await view.findByText('Invalid credentials')
    expect(auth.jti).toBe('previous')
    expect(navigate).not.toHaveBeenCalled()
  })

  it.each([
    ['/profile?tab=details', '/profile?tab=details'],
    ['//evil.example', '/categories'],
    ['/%2f%2fevil.example', '/categories'],
  ])('redirects safely from %s', async (returnUrl, destination) => {
    query = { returnUrl }
    const view = setup(Login)
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(destination))
    expect(useAuthStore().jti).toBe('new')
    expect(useAuthStore().verified).toBe(true)
    expect(localStorage.getItem('nuxt-tutorial-token')).toBe(useAuthStore().token)
  })

  it('uses tab storage when remember me is unchecked', async () => {
    const view = setup(Login)
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password'), 'secret')
    await fireEvent.click(view.getByLabelText('Remember me'))
    await fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/categories'))
    expect(sessionStorage.getItem('nuxt-tutorial-token')).toBe(useAuthStore().token)
    expect(localStorage.getItem('nuxt-tutorial-token')).toBeNull()
  })

  it('does not replace a session created while login is in flight', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => { await pending; return success(request) }
    const view = setup(Login)
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    const auth = useAuthStore()
    auth.setToken(token('replacement'))
    release?.()
    await waitFor(() => expect(view.getByRole('button', { name: 'Sign in' }).hasAttribute('disabled')).toBe(false))
    expect(auth.jti).toBe('replacement')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('prevents a second login while session verification is pending', async () => {
    let release: (verified: boolean) => void = () => {}
    verify.mockImplementation(() => new Promise<boolean>((resolve) => { release = resolve }))
    const view = setup(Login)
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(verify).toHaveBeenCalledOnce())
    const button = view.getByRole('button', { name: 'Sign in' })
    expect(button.hasAttribute('disabled')).toBe(true)
    const form = button.closest('form')
    if (!form) throw new Error('Login form not found')
    await fireEvent.submit(form)
    expect(requests).toHaveLength(1)
    release(true)
    await waitFor(() => expect(navigate).toHaveBeenCalledOnce())
  })

  it('validates all registration fields and retains a 422 field error', async () => {
    handler = async () => { throw new AppError('BUSINESS_RULE', 422, 'Registration rejected', { email: 'Email unavailable' }) }
    const view = setup(Register)
    await fireEvent.click(view.getByRole('button', { name: 'Create account' }))
    for (const message of ['First name is required', 'Last name is required', 'Username must be 3 to 50 characters', 'Enter a valid email address', 'Password is required', 'Passwords must match']) await view.findByText(message)
    await fireEvent.update(view.getByLabelText('First name'), 'Alex')
    await fireEvent.update(view.getByLabelText('Last name'), 'Lee')
    await fireEvent.update(view.getByLabelText('Username'), 'alex')
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password', { exact: true }), 'secret')
    await fireEvent.update(view.getByLabelText('Confirm password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Create account' }))
    await view.findByText('Registration rejected')
    await view.findByText('Email unavailable')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('validates OTPs and reports invalid codes', async () => {
    query = { email: 'alex@example.com' }
    handler = async () => { throw new AppError('VALIDATION', 400, 'Code expired') }
    const view = setup(Activate)
    await fireEvent.update(view.getByLabelText('Activation code'), '12345')
    await fireEvent.click(view.getByRole('button', { name: 'Activate account' }))
    await view.findByText('Enter the 6-digit code')
    expect(requests).toHaveLength(0)
    await fireEvent.update(view.getByLabelText('Activation code'), '012345')
    await fireEvent.click(view.getByRole('button', { name: 'Activate account' }))
    await view.findByText('Code expired')
    expect(JSON.parse(String(requests[0]?.data))).toEqual({ email: 'alex@example.com', activation_code: '012345' })
  })

  it('passes registration email to activation and returns to login after activation', async () => {
    const view = setup(Register)
    await fireEvent.update(view.getByLabelText('First name'), 'Alex')
    await fireEvent.update(view.getByLabelText('Last name'), 'Lee')
    await fireEvent.update(view.getByLabelText('Username'), 'alex')
    await fireEvent.update(view.getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(view.getByLabelText('Password', { exact: true }), 'secret')
    await fireEvent.update(view.getByLabelText('Confirm password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ path: '/activate-account', query: { email: 'alex@example.com' } }))
    cleanup()
    navigate.mockClear()
    query = { email: 'alex@example.com' }
    const activation = setup(Activate)
    await fireEvent.update(activation.getByLabelText('Activation code'), '012345')
    await fireEvent.click(activation.getByRole('button', { name: 'Activate account' }))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/login'))
  })

  it('shows a neutral recovery confirmation', async () => {
    const view = setup(Forgot)
    await fireEvent.update(view.getByLabelText('Email'), 'unknown@example.com')
    await fireEvent.click(view.getByRole('button', { name: 'Send reset link' }))
    await view.findByText('If an account exists for this email, a reset link has been sent.')
  })

  it('places the reset token in the query and replaces history on success', async () => {
    query = { token: 'reset+token' }
    const view = setup(Reset)
    await fireEvent.update(view.getByLabelText('New password'), 'secret')
    await fireEvent.update(view.getByLabelText('Confirm password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Reset password' }))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/login', { replace: true }))
    expect(requests[0]?.params).toEqual({ token: 'reset+token' })
    expect(JSON.parse(String(requests[0]?.data))).toEqual({ new_password: 'secret', confirm_password: 'secret' })
  })

  it('rejects mismatched passwords, missing tokens and expired tokens', async () => {
    const view = setup(Reset)
    await fireEvent.update(view.getByLabelText('New password'), 'secret')
    await fireEvent.update(view.getByLabelText('Confirm password'), 'different')
    await fireEvent.click(view.getByRole('button', { name: 'Reset password' }))
    await view.findByText('Passwords must match')
    expect(requests).toHaveLength(0)
    await fireEvent.update(view.getByLabelText('Confirm password'), 'secret')
    await fireEvent.click(view.getByRole('button', { name: 'Reset password' }))
    await view.findByText('This reset link is invalid. Please request a new one.')
    query.token = 'expired'
    handler = async () => { throw new AppError('VALIDATION', 400, 'Token expired') }
    await fireEvent.click(view.getByRole('button', { name: 'Reset password' }))
    await view.findByText('Token expired')
    expect(navigate).not.toHaveBeenCalled()
  })
})
