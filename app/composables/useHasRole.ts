import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useAuthStore } from '../stores/auth'

/**
 * Keeps programmatic role checks reactive to both claims and the requested role.
 * @param role - A role name, reactive ref or getter.
 * @returns A computed access decision; the API remains authoritative.
 */
export function useHasRole(role: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  // toValue tracks reactive inputs inside the computed effect.
  return computed(() => auth.hasRole(toValue(role)))
}
