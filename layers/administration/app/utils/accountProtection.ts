/** User shape needed to decide whether lock controls permit an account action. */
export interface LockableUser {
  id: number
  account_locked: boolean
}

/**
 * Prevents locking, but never blocking, the current account.
 * @param user - The row receiving the lock action.
 * @param currentUserId - The verified current account ID, or null.
 * @returns Whether the lock action is prohibited.
 */
export function isLockSelfProhibited(user: LockableUser, currentUserId: number | null): boolean {
  return !user.account_locked && currentUserId !== null && currentUserId === user.id
}
