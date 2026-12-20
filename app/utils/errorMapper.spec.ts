import { describe, expect, it } from 'vitest'
import { AppError } from '../types/api'
import { mapApiError } from './errorMapper'

describe('mapApiError', () => {
  it.each([
    [400, 'VALIDATION'],
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'BUSINESS_RULE'],
    [500, 'SERVER'],
  ] as const)('maps HTTP %i to %s', (status, kind) => {
    const mapped = mapApiError({
      isAxiosError: true,
      response: { status, data: { data: { detail: 'Request rejected' } } },
    })
    expect(mapped).toBeInstanceOf(AppError)
    expect(mapped.kind).toBe(kind)
    expect(mapped.status).toBe(status)
    expect(mapped.message).toBe(status === 500
      ? 'An unexpected server error occurred. Please try again.'
      : 'Request rejected')
  })

  it('maps a missing response to NETWORK without exposing transport details', () => {
    const mapped = mapApiError({ isAxiosError: true, message: 'secret network detail' })
    expect(mapped.kind).toBe('NETWORK')
    expect(mapped.message).toBe('Unable to connect. Please try again.')
  })

  it('retains only string validation messages from the envelope', () => {
    const mapped = mapApiError({
      isAxiosError: true,
      response: {
        status: 400,
        data: { data: { detail: 'Invalid input', fieldErrors: { email: 'Invalid', id: 1 } } },
      },
    })
    expect(mapped.fieldErrors).toEqual({ email: 'Invalid' })
  })

  it('hides server details and preserves an existing AppError', () => {
    const mapped = mapApiError({
      isAxiosError: true,
      response: { status: 503, data: { message: 'private server detail' } },
    })
    expect(mapped.message).toBe('An unexpected server error occurred. Please try again.')
    expect(mapApiError(mapped)).toBe(mapped)
  })

  it('uses the envelope message if problem details are unavailable', () => {
    const mapped = mapApiError({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Record changed' } },
    })
    expect(mapped.message).toBe('Record changed')
  })
})
