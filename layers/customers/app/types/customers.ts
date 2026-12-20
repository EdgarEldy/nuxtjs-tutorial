/** Customer fields accepted by the create and replace endpoints. */
export interface CustomerRequest {
  first_name: string
  last_name: string
  telephone: string
  email: string
  address: string
}

/** One ordered product line; a product ordered twice yields two distinct lines. */
export interface OrderedProductResponse {
  order_id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  total: number
}

/** Customer representation, preserving the API's snake_case fields. */
export interface CustomerResponse extends CustomerRequest {
  id: number
  products: OrderedProductResponse[]
  total: number
}

/** One item line embedded in a customer order. */
export interface CustomerOrderItemResponse {
  id: number
  product_id: number
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}

/** One order returned by the customer order history endpoint. */
export interface CustomerOrderResponse {
  id: number
  order_number: string
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED'
  quantity: number
  total_amount: number
  items: CustomerOrderItemResponse[]
}

/** Zero-based pagination and optional customer name search. */
export interface CustomerParams {
  page: number
  size: number
  sort?: string
  search?: string
}

/** Zero-based pagination parameters for a customer's order history. */
export interface CustomerOrderParams {
  page: number
  size: number
  sort?: string
}
