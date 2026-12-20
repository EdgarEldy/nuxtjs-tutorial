import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useProductsService } from '../services/products'
import type { ProductParams, ProductResponse } from '../types/products'
import type { PageResponse } from '../../../../app/types/api'

/**
 * Loads a public, paginated and filtered product list under a parameter-specific cache key.
 * The query is marked public so SSR may dehydrate it into the client payload.
 * @param params - Reactive zero-based pagination and filter parameters.
 * @returns Reactive query data, status and retry action.
 */
export function useProducts(params: Ref<ProductParams>): UseQueryReturnType<PageResponse<ProductResponse>, Error> {
  const service = useProductsService()
  // The key snapshot also supplies the request, avoiding races when filters change.
  const queryKey = computed(() => ['products', 'list', { ...params.value }] as const)
  return useQuery({
    queryKey,
    queryFn: ({ queryKey: key }) => service.getAll(key[2]),
    placeholderData: previous => previous,
    meta: { public: true },
  })
}

/**
 * Loads a product and its images when a valid identifier is available.
 * The query is marked public so SSR may dehydrate it into the client payload.
 * @param id - Reactive product identifier, or null for an invalid route.
 * @returns Reactive query data, status and retry action.
 */
export function useProduct(id: Ref<number | null>): UseQueryReturnType<ProductResponse, Error> {
  const service = useProductsService()
  // A disabled query never sends an invalid route parameter to the API.
  const queryKey = computed(() => ['products', 'detail', id.value] as const)
  return useQuery({
    queryKey,
    enabled: computed(() => id.value !== null),
    queryFn: ({ queryKey: key }) => {
      const productId = key[2]
      if (productId === null) throw new Error('Invalid product identifier')
      return service.getById(productId)
    },
    meta: { public: true },
  })
}
