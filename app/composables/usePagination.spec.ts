import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { usePagination } from './usePagination'

describe('usePagination', () => {
  it('uses zero-based API defaults and resets manually', () => {
    const pagination = usePagination()
    expect(pagination.page.value).toBe(0)
    expect(pagination.size.value).toBe(10)
    expect(pagination.sort.value).toBe('')
    pagination.page.value = 4
    pagination.resetPage()
    expect(pagination.page.value).toBe(0)
  })

  it('returns to the first page when a nested filter changes', async () => {
    const filters = ref({ search: { value: '' } })
    const pagination = usePagination(filters)
    pagination.page.value = 3
    filters.value.search.value = 'new'
    await nextTick()
    expect(pagination.page.value).toBe(0)
  })
})
