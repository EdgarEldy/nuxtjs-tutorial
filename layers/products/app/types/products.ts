/** Product data accepted by the create and replace endpoints. */
export interface ProductRequest {
  category_id: number
  product_name: string
  unit_price: number
  description?: string
}

/** Image metadata embedded in a product response. */
export interface ProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}

/** Product representation, preserving the API's snake_case fields. */
export interface ProductResponse {
  id: number
  product_name: string
  unit_price: number
  description: string
  active: boolean
  category_id: number
  category_name: string
  images: ProductImageResponse[]
}

/** Contract-compliant, zero-based pagination parameters and optional public filters for the product list. */
export interface ProductParams {
  page: number
  size: number
  sort?: string
  categoryId?: number | null
  productName?: string | null
  minPrice?: number | null
  maxPrice?: number | null
}
