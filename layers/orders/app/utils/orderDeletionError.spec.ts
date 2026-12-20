import { describe, expect, it } from 'vitest'
import { AppError } from '../../../../app/types/api'
import { orderDeletionError } from './orderDeletionError'

describe('order deletion errors', () => {
  it('preserves a 409 message when another admin changed the order first', () => {
    expect(orderDeletionError(
      new AppError('CONFLICT', 409, 'Order modified elsewhere'),
      'Unable to delete the order.',
    )).toBe('Order modified elsewhere')
  })

  it('lets the global handler own forbidden and unauthenticated failures', () => {
    expect(orderDeletionError(new AppError('FORBIDDEN', 403, 'Access denied'), 'fallback')).toBeNull()
    expect(orderDeletionError(new AppError('UNAUTHENTICATED', 401, 'Sign in again'), 'fallback')).toBeNull()
  })

  it('falls back to a generic message for server and network failures', () => {
    expect(orderDeletionError(new AppError('SERVER', 500, 'boom'), 'Unable to delete the order.')).toBe('Unable to delete the order.')
    expect(orderDeletionError(new AppError('NETWORK', 0, 'boom'), 'Unable to delete the order.')).toBe('Unable to delete the order.')
  })

  it('falls back to a generic message for an error that was not normalized', () => {
    expect(orderDeletionError(new Error('unexpected'), 'Unable to delete the order.')).toBe('Unable to delete the order.')
  })
})
