import { expect, test } from '@playwright/test'

const categoryPage = {
  content: [{ id: 3, category_name: 'Food', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', products: [] }],
  page: 0, size: 100, totalElements: 1, totalPages: 1,
}
const productPage = {
  content: [{ id: 7, product_name: 'Coffee', unit_price: 12.5, description: 'Beans', active: true, category_id: 3, category_name: 'Food', images: [] }],
  page: 0, size: 10, totalElements: 1, totalPages: 1,
}

/**
 * Produces an unexpired ADMIN fixture without requiring a real authentication backend.
 * @returns A compact token containing the documented claims.
 */
function adminToken(): string {
  const claims = { sub: 'alex', jti: 'browser-products', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return `h.${payload}.s`
}

test('public product list HTML renders over SSR without crashing or leaking credentials', async ({ request }) => {
  // The dev server still lazily compiles this route's cross-layer module graph on its first request.
  test.setTimeout(90_000)
  const response = await request.get('/products')
  expect(response.ok()).toBe(true)
  const html = await response.text()
  expect(html).not.toContain('browser-products')
  expect(html).not.toContain('Bearer ')
})

test('an anonymous visitor sees the public list without admin controls', async ({ page }) => {
  await page.route('**/api/v1/categories**', route => route.fulfill({ status: 200, json: { success: true, data: categoryPage } }))
  await page.route('**/api/v1/products**', route => route.fulfill({ status: 200, json: { success: true, data: productPage } }))
  await page.goto('/products')
  await expect(page.getByText('Coffee')).toBeVisible()
  await expect(page.getByText('$12.50')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create product' })).toHaveCount(0)
})

test('an ADMIN session sees validation and a 409 conflict keeps the form open', async ({ page }) => {
  let putAttempts = 0
  await page.route('**/api/v1/categories**', route => route.fulfill({ status: 200, json: { success: true, data: categoryPage } }))
  await page.route('**/api/v1/products**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'GET' && path.endsWith('/products/7')) {
      return route.fulfill({ status: 200, json: { success: true, data: productPage.content[0] } })
    }
    if (request.method() === 'GET') {
      return route.fulfill({ status: 200, json: { success: true, data: productPage } })
    }
    if (request.method() === 'PUT') {
      putAttempts += 1
      return route.fulfill({ status: 409, json: { title: 'Conflict', detail: 'Product changed elsewhere', status: 409 } })
    }
    return route.continue()
  })
  await page.addInitScript((token) => {
    localStorage.setItem('nuxt-tutorial-token', token)
  }, adminToken())
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 200, json: { success: true, data: {} } }))

  await page.goto('/products')
  await expect(page.getByText('Coffee')).toBeVisible()

  // Validation keeps an invalid draft from reaching the backend.
  await page.getByRole('button', { name: 'Create product' }).click()
  const createDialog = page.getByRole('dialog')
  await createDialog.getByLabel('Price ($)').fill('-5')
  await createDialog.getByRole('button', { name: 'Save product' }).click()
  await expect(createDialog.getByText('Category is required')).toBeVisible()
  await expect(createDialog.getByText('Price must be greater than zero')).toBeVisible()
  await createDialog.getByRole('button', { name: 'Cancel product form' }).click()

  // A 409 on update keeps the dialog open with the backend message and a reload action.
  await page.getByRole('button', { name: 'Actions for Coffee' }).click()
  await page.getByText('Edit', { exact: true }).click()
  const editDialog = page.getByRole('dialog')
  await editDialog.getByRole('button', { name: 'Save product' }).click()
  await expect(editDialog.getByText('Product changed elsewhere')).toBeVisible()
  await expect(editDialog.getByRole('button', { name: 'Reload product' })).toBeVisible()
  expect(putAttempts).toBe(1)
})
