import { describe, expect, it } from 'vitest'
import { AppError } from '../../../../app/types/api'
import { customerDeletionError } from './customerDeletionError'

describe('customer deletion errors', () => {
  it('preserves the 422 message for a customer that still has orders', () => {
    expect(customerDeletionError(
      new AppError('BUSINESS_RULE', 422, 'Customer still has orders'),
      'Unable to delete the customer.',
    )).toBe('Customer still has orders')
  })

  it('lets the global handler own forbidden and unauthenticated failures', () => {
    expect(customerDeletionError(new AppError('FORBIDDEN', 403, 'Access denied'), 'fallback')).toBeNull()
    expect(customerDeletionError(new AppError('UNAUTHENTICATED', 401, 'Sign in again'), 'fallback')).toBeNull()
  })

  it('falls back to a generic message for server and network failures', () => {
    expect(customerDeletionError(new AppError('SERVER', 500, 'boom'), 'Unable to delete the customer.')).toBe('Unable to delete the customer.')
    expect(customerDeletionError(new AppError('NETWORK', 0, 'boom'), 'Unable to delete the customer.')).toBe('Unable to delete the customer.')
  })

  it('falls back to a generic message for an error that was not normalized', () => {
    expect(customerDeletionError(new Error('unexpected'), 'Unable to delete the customer.')).toBe('Unable to delete the customer.')
  })
})
