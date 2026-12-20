import { dehydrate, QueryClient, type DehydratedState } from '@tanstack/vue-query'

/**
 * Creates a cache with consistent defaults for one Nuxt application or SSR request.
 * @returns A fresh query client that must not be shared between requests.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  })
}

/**
 * Restricts SSR payloads to successful data explicitly classified as public.
 * @param client - The query client belonging to this request.
 * @returns A dehydrated state without private queries or mutation variables.
 */
export function dehydratePublic(client: QueryClient): DehydratedState {
  return dehydrate(client, {
    shouldDehydrateQuery: query => query.state.status === 'success' && query.meta?.public === true,
    shouldDehydrateMutation: () => false,
  })
}
