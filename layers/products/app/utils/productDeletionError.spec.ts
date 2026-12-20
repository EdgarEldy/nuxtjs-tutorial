import { describe, expect, it } from 'vitest'
import { AppError } from '../../../../app/types/api'
import { productDeletionError } from './productDeletionError'

describe('product deletion errors', () => {
  it('preserves a business rule message', () => {
    expect(productDeletionError(
      new AppError('BUSINESS_RULE', 422, 'Product still referenced by an order'),
      'Unable to delete the product.',
    )).toBe('Product still referenced by an order')
  })

  it('lets the global handler own forbidden and unauthenticated failures', () => {
    expect(productDeletionError(new AppError('FORBIDDEN', 403, 'Access denied'), 'fallback')).toBeNull()
    expect(productDeletionError(new AppError('UNAUTHENTICATED', 401, 'Sign in again'), 'fallback')).toBeNull()
  })

  it('falls back to a generic message for server and network failures', () => {
    expect(productDeletionError(new AppError('SERVER', 500, 'boom'), 'Unable to delete the product.')).toBe('Unable to delete the product.')
    expect(productDeletionError(new AppError('NETWORK', 0, 'boom'), 'Unable to delete the product.')).toBe('Unable to delete the product.')
  })

  it('falls back to a generic message for an error that was not normalized', () => {
    expect(productDeletionError(new Error('unexpected'), 'Unable to delete the product.')).toBe('Unable to delete the product.')
  })
})
