import { useMutation, useQueryClient, type UseMutationReturnType } from '@tanstack/vue-query'
import { useCategoriesService } from '../services/categories'
import type { CategoryRequest, CategoryResponse } from '../types/categories'

/** Identifies the category and its replacement request for an update mutation. */
export interface CategoryUpdateVariables {
  id: number
  request: CategoryRequest
}

/**
 * Creates a category and refreshes the public category caches.
 * @returns A mutation accepting the category request.
 */
export function useCreateCategoryMutation(): UseMutationReturnType<CategoryResponse, Error, CategoryRequest, unknown> {
  const service = useCategoriesService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CategoryRequest) => service.create(request),
    // The category list is public, so every visitor's cache must be refreshed on success.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['categories'] }),
    gcTime: 0,
  })
}

/**
 * Updates a category and refreshes the public category caches.
 * @returns A mutation accepting an identifier and replacement request.
 */
export function useUpdateCategoryMutation(): UseMutationReturnType<CategoryResponse, Error, CategoryUpdateVariables, unknown> {
  const service = useCategoriesService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: CategoryUpdateVariables) => service.update(id, request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['categories'] }),
    gcTime: 0,
  })
}

/**
 * Deletes a category only after the server accepts the operation.
 * @returns A mutation accepting a category identifier.
 */
export function useDeleteCategoryMutation(): UseMutationReturnType<void, Error, number, unknown> {
  const service = useCategoriesService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['categories'] }),
    gcTime: 0,
  })
}
