import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { useCategoriesService } from '../../../categories/app/services/categories'
import type { CategoryResponse } from '../../../categories/app/types/categories'
import type { PageResponse } from '../../../../app/types/api'

/**
 * Loads every public category page so the product selector never silently truncates the options.
 * The query is marked public so SSR may dehydrate it into the client payload.
 * @returns A cached query containing all category pages combined into one list.
 */
export function useCategoryOptions(): UseQueryReturnType<PageResponse<CategoryResponse>, Error> {
  const service = useCategoriesService()
  return useQuery({
    queryKey: ['categories', 'all'],
    queryFn: async () => {
      const first = await service.getAll({ page: 0, size: 100 })
      const content = [...first.content]
      // The category list is paginated; a selector must walk every remaining page.
      for (let page = 1; page < first.totalPages; page++) {
        const next = await service.getAll({ page, size: 100 })
        content.push(...next.content)
      }
      return { ...first, content }
    },
    meta: { public: true },
  })
}
