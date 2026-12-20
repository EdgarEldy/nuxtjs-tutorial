import { ref, watch, type Ref } from 'vue'

/**
 * Keeps API pagination zero-based and resets the page when filters change.
 * @typeParam Filters - The shape of the optional reactive filters.
 * @param filters - Filters whose nested changes invalidate the current page.
 * @returns Reactive page, size, sort and a reset action.
 */
export function usePagination<Filters = unknown>(filters?: Ref<Filters>) {
  const page = ref(0)
  const size = ref(10)
  const sort = ref('')

  /**
   * Restarts pagination after the result set changes.
   * @returns Nothing; the API page becomes zero.
   */
  function resetPage(): void {
    page.value = 0
  }

  // Deep Vue watches observe nested filter changes, not just replacement of the object.
  if (filters) watch(filters, resetPage, { deep: true })
  return { page, size, sort, resetPage }
}
