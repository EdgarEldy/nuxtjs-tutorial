import { describe, expect, it } from 'vitest'
import { AppError } from '../../../../app/types/api'
import { categoryDeletionError } from './categoryDeletionError'

describe('category deletion errors', () => {
  it('preserves the 422 message for a category that still has products', () => {
    expect(categoryDeletionError(
      new AppError('BUSINESS_RULE', 422, 'Category still has products'),
      'Unable to delete the category.',
    )).toBe('Category still has products')
  })

  it('lets the global handler own forbidden and unauthenticated failures', () => {
    expect(categoryDeletionError(new AppError('FORBIDDEN', 403, 'Access denied'), 'fallback')).toBeNull()
    expect(categoryDeletionError(new AppError('UNAUTHENTICATED', 401, 'Sign in again'), 'fallback')).toBeNull()
  })

  it('falls back to a generic message for server and network failures', () => {
    expect(categoryDeletionError(new AppError('SERVER', 500, 'boom'), 'Unable to delete the category.')).toBe('Unable to delete the category.')
    expect(categoryDeletionError(new AppError('NETWORK', 0, 'boom'), 'Unable to delete the category.')).toBe('Unable to delete the category.')
  })

  it('falls back to a generic message for an error that was not normalized', () => {
    expect(categoryDeletionError(new Error('unexpected'), 'Unable to delete the category.')).toBe('Unable to delete the category.')
  })
})
