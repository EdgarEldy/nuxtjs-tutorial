import { expect, test } from '@playwright/test'

const customer = {
  id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St',
  products: [
    { order_id: 11, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 1, total: 12.5 },
    { order_id: 15, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, total: 25 },
  ],
  total: 37.5,
}
const customerPage = { content: [customer], page: 0, size: 10, totalElements: 1, totalPages: 1 }
const orderHistoryPage = {
  content: [{ id: 11, order_number: 'ORD-11', status: 'CONFIRMED', quantity: 1, total_amount: 12.5, items: [{ id: 1, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 1, subtotal: 12.5 }] }],
  page: 0, size: 10, totalElements: 1, totalPages: 1,
}

/**
 * Produces an unexpired ADMIN fixture without requiring a real authentication backend.
 * @returns A compact token containing the documented claims.
 */
function adminToken(): string {
  const claims = { sub: 'alex', jti: 'browser-customers', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return `h.${payload}.s`
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((token) => {
    localStorage.setItem('nuxt-tutorial-token', token)
  }, adminToken())
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 200, json: { success: true, data: {} } }))
})

test('an authenticated session searches customers by name', async ({ page }) => {
  let lastSearch: string | null | undefined
  await page.route('**/api/v1/customers?**', async (route) => {
    const url = new URL(route.request().url())
    lastSearch = url.searchParams.get('search')
    return route.fulfill({ status: 200, json: { success: true, data: customerPage } })
  })
  await page.goto('/customers')
  await expect(page.getByText('Alex Lee')).toBeVisible()
  await page.getByLabel('Search customers by name').fill('Lee')
  await expect.poll(() => lastSearch).toBe('Lee')
})

test('a duplicate email on creation keeps the form open with the backend message', async ({ page }) => {
  await page.route('**/api/v1/customers?**', route => route.fulfill({ status: 200, json: { success: true, data: customerPage } }))
  await page.route('**/api/v1/customers', async (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 422, json: { title: 'Business rule violation', detail: 'Email already used', status: 422, fieldErrors: { email: 'Unavailable' } } })
    }
    return route.continue()
  })
  await page.goto('/customers')
  await expect(page.getByText('Alex Lee')).toBeVisible()
  await page.getByRole('button', { name: 'Create customer' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('First name').fill('Sam')
  await dialog.getByLabel('Last name').fill('Lee')
  await dialog.getByLabel('Email').fill('alex@example.com')
  await dialog.getByLabel('Phone').fill('+1 555-0199')
  await dialog.getByLabel('Address').fill('2 Main St')
  await dialog.getByRole('button', { name: 'Save customer' }).click()
  await expect(dialog.getByText('Email already used')).toBeVisible()
  await expect(dialog.getByText('Unavailable')).toBeVisible()
  await expect(dialog.getByLabel('Email')).toHaveValue('alex@example.com')
})

test('the customer detail page lists one row per order, including a product ordered twice', async ({ page }) => {
  await page.route('**/api/v1/customers/3', route => route.fulfill({ status: 200, json: { success: true, data: customer } }))
  await page.goto('/customers/3')
  await expect(page.getByText('Alex Lee')).toBeVisible()
  const rows = page.getByRole('row').filter({ hasText: 'Coffee' })
  await expect(rows).toHaveCount(2)
  await expect(page.getByText('Total: $37.50')).toBeVisible()
})

test('the customer order history page paginates past orders', async ({ page }) => {
  await page.route('**/api/v1/customers/3', route => route.fulfill({ status: 200, json: { success: true, data: customer } }))
  await page.route('**/api/v1/customers/3/orders**', route => route.fulfill({ status: 200, json: { success: true, data: orderHistoryPage } }))
  await page.goto('/customers/3/orders')
  await expect(page.getByText('Alex Lee')).toBeVisible()
  await expect(page.getByText('ORD-11')).toBeVisible()
  await expect(page.getByText('$12.50')).toBeVisible()
  await expect(page.getByText('CONFIRMED')).toBeVisible()
})

test('protected customer list HTML does not leak credentials or customer data', async ({ request }) => {
  const response = await request.get('/customers')
  expect(response.ok()).toBe(true)
  const html = await response.text()
  expect(html).not.toContain('browser-customers')
  expect(html).not.toContain('Alex Lee')
  expect(html).not.toContain('Bearer ')
})
