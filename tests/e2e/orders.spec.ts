import { expect, test } from '@playwright/test'

const orderWithoutAssociations = {
  id: 6, order_number: 'ORD-6', status: 'PENDING', customer: null, product: null, quantity: 1, total_amount: 10,
  items: [{ id: 2, product_id: 9, product_name: 'Tea', unit_price: 10, quantity: 1, subtotal: 10 }],
}
const orderPage = { content: [orderWithoutAssociations], page: 0, size: 10, totalElements: 1, totalPages: 1 }
const emptyCart = { id: 1, items: [], total: 0 }
const filledCart = { id: 1, items: [{ id: 4, product_id: 9, product_name: 'Tea', unit_price: 10, quantity: 1, subtotal: 10 }], total: 10 }
const checkedOutOrder = { ...orderWithoutAssociations, id: 7, order_number: 'ORD-7', total_amount: 10 }
const productPage = { content: [{ id: 9, product_name: 'Tea', unit_price: 10, description: '', active: true, category_id: 1, category_name: 'Drinks', images: [] }], page: 0, size: 100, totalElements: 1, totalPages: 1 }

/**
 * Produces an unexpired fixture token without requiring a real authentication backend.
 * @param roles - Roles to embed in the token.
 * @param jti - Session identifier to embed in the token.
 * @returns A compact token containing the documented claims.
 */
function token(roles: string[], jti = 'browser-orders'): string {
  const claims = { sub: 'alex', jti, roles, permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return `h.${payload}.s`
}

test('an unauthenticated visitor is redirected to login with a return URL', async ({ page }) => {
  await page.goto('/orders')
  await expect(page).toHaveURL(/\/login\?returnUrl=.*orders/)
})

test('an authenticated non-admin session can check out but sees no admin actions', async ({ page }) => {
  await page.addInitScript((value) => { localStorage.setItem('nuxt-tutorial-token', value) }, token([]))
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 200, json: { success: true, data: {} } }))
  await page.route('**/api/v1/orders?**', route => route.fulfill({ status: 200, json: { success: true, data: orderPage } }))
  await page.route('**/api/v1/products?**', route => route.fulfill({ status: 200, json: { success: true, data: productPage } }))
  await page.route('**/api/v1/cart', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 200, json: { success: true, data: emptyCart } })
    return route.continue()
  })

  await page.goto('/orders')
  await expect(page.getByText('ORD-6')).toBeVisible()
  await expect(page.getByText('Customer unavailable')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create order' })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for ORD-6' }).click()
  await expect(page.getByText('Edit', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Update status')).toHaveCount(0)
  await expect(page.getByText('Delete', { exact: true })).toHaveCount(0)
})

test('checking out adds a cart item and shows the server-authoritative total', async ({ page }) => {
  await page.addInitScript((value) => { localStorage.setItem('nuxt-tutorial-token', value) }, token([]))
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 200, json: { success: true, data: {} } }))
  await page.route('**/api/v1/orders?**', route => route.fulfill({ status: 200, json: { success: true, data: orderPage } }))
  await page.route('**/api/v1/products?**', route => route.fulfill({ status: 200, json: { success: true, data: productPage } }))
  let cartState = emptyCart
  await page.route('**/api/v1/cart', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ status: 200, json: { success: true, data: cartState } })
    return route.continue()
  })
  await page.route('**/api/v1/cart/items', async (route) => {
    if (route.request().method() === 'POST') {
      cartState = filledCart
      return route.fulfill({ status: 200, json: { success: true, data: filledCart } })
    }
    return route.continue()
  })
  await page.route('**/api/v1/orders', async (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 200, json: { success: true, data: checkedOutOrder } })
    }
    return route.continue()
  })

  await page.goto('/orders')
  await page.getByRole('button', { name: 'Create order' }).click()
  const dialog = page.getByRole('dialog')
  // Vuetify's native select input does not itself receive pointer events; only its wrapping field does.
  await dialog.getByLabel('Product').click({ force: true })
  await page.getByRole('option', { name: 'Tea' }).click()
  await dialog.getByRole('button', { name: 'Add to cart' }).click()
  await expect(dialog.getByText('Estimated total: $10.00')).toBeVisible()
  await dialog.getByRole('button', { name: 'Checkout' }).click()
  await expect(dialog.getByText('Order ORD-7 saved. Total: $10.00')).toBeVisible()
})

test('an ADMIN session changes an order status', async ({ page }) => {
  await page.addInitScript((value) => { localStorage.setItem('nuxt-tutorial-token', value) }, token(['ADMIN']))
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 200, json: { success: true, data: {} } }))
  await page.route('**/api/v1/orders?**', route => route.fulfill({ status: 200, json: { success: true, data: orderPage } }))
  let statusAttempts = 0
  await page.route('**/api/v1/orders/6/status', async (route) => {
    statusAttempts += 1
    return route.fulfill({ status: 200, json: { success: true, data: { ...orderWithoutAssociations, status: 'CONFIRMED' } } })
  })
  await page.route('**/api/v1/orders/6', route => route.fulfill({ status: 200, json: { success: true, data: orderWithoutAssociations } }))

  await page.goto('/orders')
  await expect(page.getByText('ORD-6')).toBeVisible()
  await page.getByRole('button', { name: 'Actions for ORD-6' }).click()
  await page.getByText('Update status').click()
  const dialog = page.getByRole('dialog', { name: 'Update Status' })
  await dialog.getByLabel('Status', { exact: true }).click({ force: true })
  await page.getByRole('option', { name: 'CONFIRMED' }).click()
  await dialog.getByRole('button', { name: 'Save status' }).click()
  await expect(dialog).toHaveCount(0)
  expect(statusAttempts).toBe(1)
})

test('protected orders list HTML does not leak credentials or order data', async ({ request }) => {
  const response = await request.get('/orders')
  expect(response.ok()).toBe(true)
  const html = await response.text()
  expect(html).not.toContain('browser-orders')
  expect(html).not.toContain('ORD-6')
  expect(html).not.toContain('Bearer ')
})
