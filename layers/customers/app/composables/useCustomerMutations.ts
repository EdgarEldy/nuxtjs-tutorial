import { useMutation, useQueryClient, type QueryClient, type UseMutationReturnType } from '@tanstack/vue-query'
import { useAuthStore } from '../../../../app/stores/auth'
import { useCustomersService } from '../services/customers'
import type { CustomerRequest, CustomerResponse } from '../types/customers'

/** Identifies the customer and replacement fields for an update mutation. */
export interface CustomerUpdateVariables {
  id: number
  request: CustomerRequest
}

/**
 * Invalidates every cached customer query belonging to the current session.
 * @param queryClient - The active Vue Query client.
 * @param jti - The current session identifier.
 * @returns Nothing; matching queries are marked stale and refetched.
 */
function invalidateCustomers(queryClient: QueryClient, jti: string | null): void {
  void queryClient.invalidateQueries({
    predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'customers' && query.queryKey[2] === jti,
  })
}

/**
 * Creates a customer and refreshes private customer pages for the current session.
 * @returns A mutation accepting the customer fields.
 */
export function useCreateCustomerMutation(): UseMutationReturnType<CustomerResponse, Error, CustomerRequest, unknown> {
  const service = useCustomersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (request: CustomerRequest) => service.create(request),
    onSuccess: () => invalidateCustomers(queryClient, auth.jti),
    gcTime: 0,
  })
}

/**
 * Replaces a customer and lets the caller handle a duplicate-email rejection.
 * @returns A mutation accepting an identifier and replacement fields.
 */
export function useUpdateCustomerMutation(): UseMutationReturnType<CustomerResponse, Error, CustomerUpdateVariables, unknown> {
  const service = useCustomersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: CustomerUpdateVariables) => service.update(id, request),
    onSuccess: () => invalidateCustomers(queryClient, auth.jti),
    gcTime: 0,
  })
}

/**
 * Deletes a customer and refreshes private customer pages for the current session.
 * @returns A mutation accepting a customer identifier.
 */
export function useDeleteCustomerMutation(): UseMutationReturnType<void, Error, number, unknown> {
  const service = useCustomersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => invalidateCustomers(queryClient, auth.jti),
    gcTime: 0,
  })
}
