import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import type { PageResponse } from '../../../../app/types/api'
import { useCustomersService } from '../../../customers/app/services/customers'
import type { CustomerResponse } from '../../../customers/app/types/customers'
import { useProductsService } from '../../../products/app/services/products'
import type { ProductResponse } from '../../../products/app/types/products'

/**
 * Collects every server page of a selector resource so the order form never silently truncates it.
 * @param getPage - Resource reader called with a zero-based page.
 * @returns Every item across all server pages.
 */
async function loadAllPages<T>(getPage: (page: number) => Promise<PageResponse<T>>): Promise<T[]> {
  const first = await getPage(0)
  const content = [...first.content]
  for (let page = 1; page < first.totalPages; page++) {
    const next = await getPage(page)
    content.push(...next.content)
  }
  return content
}

/**
 * Loads every product, and in edit mode every customer, for the order form selectors.
 * Products use the public catalog and never need a session; customers are private and scoped to it.
 * @param open - Whether the order form dialog is currently visible.
 * @param editing - Whether an existing order is being edited, which also needs the customer selector.
 * @returns Product and customer option queries.
 */
export function useOrderFormOptions(open: Ref<boolean>, editing: Ref<boolean>): {
  products: UseQueryReturnType<ProductResponse[], Error>
  customers: UseQueryReturnType<CustomerResponse[], Error>
} {
  const auth = useAuthStore()
  const productsService = useProductsService()
  const customersService = useCustomersService()
  const products = useQuery({
    queryKey: ['products', 'order-form-options'],
    enabled: open,
    queryFn: () => loadAllPages(page => productsService.getAll({
      page, size: 100, categoryId: null, productName: null, minPrice: null, maxPrice: null,
    })),
    meta: { public: true },
  })
  const customers = useQuery({
    queryKey: computed(() => ['customers', 'order-form-options', auth.jti, auth.sessionRevision] as const),
    enabled: computed(() => import.meta.client && open.value && editing.value && auth.isAuthenticated),
    queryFn: () => loadAllPages(page => customersService.getAll({ page, size: 100 })),
  })
  return { products, customers }
}
