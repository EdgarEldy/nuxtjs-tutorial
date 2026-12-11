import { describe, expect, it } from 'vitest'
import { calculateRbacDiff } from './rbacDiff'
import { isLockSelfProhibited } from './accountProtection'

describe('RBAC assignment diffs', () => {
  it('returns only newly selected IDs', () => {
    expect(calculateRbacDiff([1, 2], [1, 2, 3])).toEqual({ add: [3], remove: [] })
  })

  describe('self-lock protection', () => {
    it('prevents locking the verified current account', () => {
      expect(isLockSelfProhibited({ id: 12, account_locked: false }, 12)).toBe(true)
    })

    it('allows unlocking the current account and does not block unknown verification', () => {
      expect(isLockSelfProhibited({ id: 12, account_locked: true }, 12)).toBe(false)
      expect(isLockSelfProhibited({ id: 12, account_locked: false }, null)).toBe(false)
    })
  })

  it('returns only newly removed IDs', () => {
    expect(calculateRbacDiff([1, 2], [2])).toEqual({ add: [], remove: [1] })
  })

  it('disables saving when the draft is unchanged', () => {
    expect(calculateRbacDiff([1, 2], [2, 1])).toEqual({ add: [], remove: [] })
  })
})
