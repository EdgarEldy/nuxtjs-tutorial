import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { decodeJwt, type JwtClaims } from '../utils/jwt'

const TOKEN_KEY = 'nuxt-tutorial-token'
const TAB_MODE_KEY = 'nuxt-tutorial-session-mode'
type StorageMode = 'persistent' | 'temporary'

/**
 * Owns only the current browser session; server authorization remains authoritative.
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null)
  const claims = ref<JwtClaims | null>(null)
  const storageError = ref(false)
  const verified = ref(false)
  const sessionRevision = ref(0)
  let initialized = false
  let mode: StorageMode | null = null
  let expiryTimer: ReturnType<typeof setTimeout> | undefined

  const roles = computed(() => claims.value?.roles ?? [])
  const permissions = computed(() => claims.value?.permissions ?? [])
  const jti = computed(() => claims.value?.jti ?? null)
  const isAuthenticated = computed(() =>
    token.value !== null && claims.value !== null && claims.value.exp * 1000 > Date.now(),
  )
  const isAdmin = computed(() => verified.value && isAuthenticated.value && roles.value.includes('ADMIN'))

  /**
   * Invalidates a session at expiry, including tokens exceeding the timer limit.
   * @param expiry - JWT expiration in Unix seconds.
   * @returns Nothing; a replacement timer is scheduled.
   */
  function scheduleExpiry(expiry: number): void {
    if (expiryTimer !== undefined) clearTimeout(expiryTimer)
    if (import.meta.client) {
      const delay = Math.min(Math.max(expiry * 1000 - Date.now(), 0), 2_147_483_647)
      expiryTimer = setTimeout(() => {
        if (Date.now() >= expiry * 1000) clearToken()
        else scheduleExpiry(expiry)
      }, delay)
    }
  }

  /**
   * Establishes a session only after its token and browser storage are usable.
   * @param accessToken - The access token received from the API.
   * @param remember - Whether to persist the token beyond this browser tab.
   * @returns Whether the session was safely established.
   */
  function setToken(accessToken: string, remember = true): boolean {
    if (!import.meta.client) return false
    const decoded = decodeJwt(accessToken)
    if (!decoded) return false
    const previousToken = token.value
    const previousMode = mode
    const nextMode: StorageMode = remember ? 'persistent' : 'temporary'
    try {
      // The tab marker prevents a temporary or signed-out tab from restoring another account.
      sessionStorage.setItem(TAB_MODE_KEY, 'signed-out')
      if (remember) localStorage.setItem(TOKEN_KEY, accessToken)
      else sessionStorage.setItem(TOKEN_KEY, accessToken)
      sessionStorage.setItem(TAB_MODE_KEY, nextMode)
      if (previousToken && previousMode === 'temporary' && nextMode === 'persistent') {
        if (sessionStorage.getItem(TOKEN_KEY) === previousToken) sessionStorage.removeItem(TOKEN_KEY)
      }
    } catch {
      initialized = true
      sessionRevision.value += 1
      verified.value = false
      token.value = null
      claims.value = null
      mode = null
      if (expiryTimer !== undefined) clearTimeout(expiryTimer)
      expiryTimer = undefined
      try {
        sessionStorage.setItem(TAB_MODE_KEY, 'signed-out')
        const attemptedStorage = remember ? localStorage : sessionStorage
        if (attemptedStorage.getItem(TOKEN_KEY) === accessToken) attemptedStorage.removeItem(TOKEN_KEY)
      } catch {
        // The signed-out in-memory state remains authoritative even if storage is unavailable.
      }
      storageError.value = true
      return false
    }
    initialized = true
    storageError.value = false
    sessionRevision.value += 1
    verified.value = false
    token.value = accessToken
    claims.value = decoded
    mode = nextMode
    scheduleExpiry(decoded.exp)
    return true
  }

  /**
   * Resets the current session without deleting a different tab's credentials.
   * @param removePersistent - Whether to remove the matching persistent token.
   * @returns Nothing; storage failures remain visible to the caller.
   */
  function resetSession(removePersistent: boolean): void {
    initialized = true
    if (expiryTimer !== undefined) clearTimeout(expiryTimer)
    expiryTimer = undefined
    const previousToken = token.value
    const previousMode = mode
    sessionRevision.value += 1
    verified.value = false
    token.value = null
    claims.value = null
    mode = null
    if (import.meta.client) {
      let failed = false
      try {
        sessionStorage.setItem(TAB_MODE_KEY, 'signed-out')
        // A different token may belong to another tab and must not be deleted.
        if (removePersistent && previousToken && previousMode === 'persistent' && localStorage.getItem(TOKEN_KEY) === previousToken) localStorage.removeItem(TOKEN_KEY)
        if (previousToken && sessionStorage.getItem(TOKEN_KEY) === previousToken) sessionStorage.removeItem(TOKEN_KEY)
      } catch {
        failed = true
      }
      storageError.value = failed
    }
  }

  /**
   * Clears only credentials belonging to this tab's current session.
   * @returns Nothing; storage failures remain visible to the caller.
   */
  function clearToken(): void {
    resetSession(true)
  }

  /**
   * Handles another tab removing the persistent credential without deleting replacements.
   * @param removedToken - The credential removed by the other tab.
   * @returns Whether this tab was using that persistent credential.
   */
  function invalidatePersistentSession(removedToken: string): boolean {
    if (!import.meta.client || mode !== 'persistent' || token.value !== removedToken) return false
    // The other tab already removed storage; do not delete a newer credential.
    resetSession(false)
    return true
  }

  /**
   * Restores a browser session once without reading browser storage during SSR.
   * @returns Nothing; invalid or unavailable credentials leave the store signed out.
   */
  function restoreSession(): void {
    if (!import.meta.client || initialized) return
    initialized = true
    try {
      const tabMode = sessionStorage.getItem(TAB_MODE_KEY)
      if (tabMode === 'signed-out') return
      const temporary = tabMode !== 'persistent' ? sessionStorage.getItem(TOKEN_KEY) : null
      const stored = temporary ?? (tabMode !== 'temporary' ? localStorage.getItem(TOKEN_KEY) : null)
      if (!stored) return
      const decoded = decodeJwt(stored)
      if (!decoded) {
        sessionStorage.setItem(TAB_MODE_KEY, 'signed-out')
        return
      }
      mode = temporary ? 'temporary' : 'persistent'
      sessionRevision.value += 1
      verified.value = false
      token.value = stored
      claims.value = decoded
      scheduleExpiry(decoded.exp)
    } catch {
      storageError.value = true
    }
  }

  /**
   * Checks a role against the active, unexpired token.
   * @param role - The uppercase role name.
   * @returns Whether the current token grants the role.
   */
  function hasRole(role: string): boolean {
    return verified.value && isAuthenticated.value && roles.value.includes(role)
  }

  /**
   * Checks a permission against the active, unexpired token.
   * @param permission - The RESOURCE:ACTION permission name.
   * @returns Whether the current token grants the permission.
   */
  function hasPermission(permission: string): boolean {
    return verified.value && isAuthenticated.value && permissions.value.includes(permission)
  }

  return {
    token, claims, roles, permissions, jti, storageError, verified, sessionRevision,
    isAuthenticated, isAdmin, setToken, clearToken, invalidatePersistentSession, restoreSession, hasRole, hasPermission,
  }
})
