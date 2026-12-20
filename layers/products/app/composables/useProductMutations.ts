import { useMutation, useQueryClient, type UseMutationReturnType } from '@tanstack/vue-query'
import { useProductsService } from '../services/products'
import type { ProductRequest, ProductResponse } from '../types/products'

/** Identifies the product and its replacement request for an update mutation. */
export interface ProductUpdateVariables {
  id: number
  request: ProductRequest
}

/**
 * Creates a product and refreshes the public product and category caches.
 * @returns A mutation accepting the product request.
 */
export function useCreateProductMutation(): UseMutationReturnType<ProductResponse, Error, ProductRequest, unknown> {
  const service = useProductsService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: ProductRequest) => service.create(request),
    // Category details embed their products, so both feature caches can become stale.
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
    ]),
    gcTime: 0,
  })
}

/**
 * Replaces a product and refreshes the public product and category caches.
 * @returns A mutation accepting an identifier and replacement request.
 */
export function useUpdateProductMutation(): UseMutationReturnType<ProductResponse, Error, ProductUpdateVariables, unknown> {
  const service = useProductsService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: ProductUpdateVariables) => service.update(id, request),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
    ]),
    gcTime: 0,
  })
}

/**
 * Deletes a product only after the server accepts the operation.
 * @returns A mutation accepting a product identifier.
 */
export function useDeleteProductMutation(): UseMutationReturnType<void, Error, number, unknown> {
  const service = useProductsService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
    ]),
    gcTime: 0,
  })
}
