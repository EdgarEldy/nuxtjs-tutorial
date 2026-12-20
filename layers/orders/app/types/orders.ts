import type { ProductResponse } from '../../../products/app/types/products'

/** Status values accepted by the order and status endpoints. */
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'

/** Direct replacement payload, used only when an ADMIN edits an existing order through PUT. */
export interface OrderRequest {
  customer_id: number
  product_id: number
  quantity: number
}

/** Status transition accepted by the ADMIN-only status endpoint. */
export interface OrderStatusUpdateRequest {
  status: OrderStatus
}

/** Customer fields embedded in an order response. */
export interface OrderCustomerResponse {
  id: number
  first_name: string
  last_name: string
  telephone: string
  email: string
  address: string
}

/** One server-priced line embedded in an order. */
export interface OrderItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/**
 * The flat order representation returned by the list and detail endpoints.
 * The contract declares `customer` and `product` as non-null, but both have been observed
 * null in practice; every screen must handle a missing association instead of assuming it is
 * always present.
 */
export interface OrderResponse {
  id: number
  order_number: string
  status: OrderStatus
  customer: OrderCustomerResponse | null
  product: ProductResponse | null
  quantity: number
  total_amount: number
  items: OrderItemResponse[]
}

/** Zero-based pagination accepted by the order list endpoint; the contract documents no further filters. */
export interface OrderParams {
  page: number
  size: number
  sort?: string
}

/** Product and positive quantity to add to the current user's cart. */
export interface CartItemRequest {
  product_id: number
  quantity: number
}

/** Replacement quantity for an existing cart item. */
export interface CartItemUpdateRequest {
  quantity: number
}

/** One server-priced item in the current cart. */
export interface CartItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/** The authenticated user's current cart; its total is only an estimate until checkout. */
export interface CartResponse {
  id: number
  items: CartItemResponse[]
  total: number
}
