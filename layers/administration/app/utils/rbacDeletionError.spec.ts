import { describe, expect, it } from 'vitest'
import { AppError } from '../../../../app/types/api'
import { rbacDeletionError } from './rbacDeletionError'

describe('RBAC deletion errors', () => {
  it('preserves a role 422 assignment message in the confirmation', () => {
    expect(rbacDeletionError(
      new AppError('BUSINESS_RULE', 422, 'Role is still assigned to users'),
      'Unable to delete the role.',
    )).toBe('Role is still assigned to users')
  })

  it('preserves a permission 422 assignment message in the confirmation', () => {
    expect(rbacDeletionError(
      new AppError('BUSINESS_RULE', 422, 'Permission is still assigned to a role'),
      'Unable to delete the permission.',
    )).toBe('Permission is still assigned to a role')
  })
})
