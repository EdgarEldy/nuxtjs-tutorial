import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useCategoriesService } from '../services/categories'
import type { CategoryParams, CategoryResponse } from '../types/categories'
import type { PageResponse } from '../../../../app/types/api'

/**
 * Loads a public, paginated category list under a parameter-specific cache key.
 * The query is marked public so SSR may dehydrate it into the client payload.
 * @param params - Reactive zero-based pagination parameters.
 * @returns Reactive query data, status and retry action.
 */
export function useCategories(params: Ref<CategoryParams>): UseQueryReturnType<PageResponse<CategoryResponse>, Error> {
  const service = useCategoriesService()
  // The key snapshot also supplies the request, avoiding races when the page changes.
  const queryKey = computed(() => ['categories', 'list', { ...params.value }] as const)
  return useQuery({
    queryKey,
    queryFn: ({ queryKey: key }) => service.getAll(key[2]),
    placeholderData: previous => previous,
    meta: { public: true },
  })
}

/**
 * Loads a category and its products when a valid identifier is available.
 * The query is marked public so SSR may dehydrate it into the client payload.
 * @param id - Reactive category identifier, or null for an invalid route.
 * @returns Reactive query data, status and retry action.
 */
export function useCategory(id: Ref<number | null>): UseQueryReturnType<CategoryResponse, Error> {
  const service = useCategoriesService()
  // A disabled query never sends an invalid route parameter to the API.
  const queryKey = computed(() => ['categories', 'detail', id.value] as const)
  return useQuery({
    queryKey,
    enabled: computed(() => id.value !== null),
    queryFn: ({ queryKey: key }) => {
      const categoryId = key[2]
      if (categoryId === null) throw new Error('Invalid category identifier')
      return service.getById(categoryId)
    },
    meta: { public: true },
  })
}
