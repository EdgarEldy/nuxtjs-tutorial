import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useAuthStore } from '../stores/auth'

/**
 * Keeps programmatic permission checks reactive to claims and requested permission.
 * @param permission - A RESOURCE:ACTION name, reactive ref or getter.
 * @returns A computed access decision; the API remains authoritative.
 */
export function useHasPermission(permission: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  // toValue tracks reactive inputs inside the computed effect.
  return computed(() => auth.hasPermission(toValue(permission)))
}
