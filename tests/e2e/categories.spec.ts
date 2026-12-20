import { expect, test } from '@playwright/test'

const categoryPage = {
  content: [{ id: 3, category_name: 'Electronics', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', products: [] }],
  page: 0, size: 10, totalElements: 1, totalPages: 1,
}

/**
 * Produces an unexpired ADMIN fixture without requiring a real authentication backend.
 * @returns A compact token containing the documented claims.
 */
function adminToken(): string {
  const claims = { sub: 'alex', jti: 'browser-categories', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return `h.${payload}.s`
}

test('public category list HTML renders over SSR without crashing or leaking credentials', async ({ request }) => {
  const response = await request.get('/categories')
  expect(response.ok()).toBe(true)
  const html = await response.text()
  expect(html).not.toContain('browser-categories')
  expect(html).not.toContain('Bearer ')
})

test('an anonymous visitor sees the public list without admin controls', async ({ page }) => {
  await page.route('**/api/v1/categories**', route => route.fulfill({ status: 200, json: { success: true, data: categoryPage } }))
  await page.goto('/categories')
  await expect(page.getByText('Electronics')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create category' })).toHaveCount(0)
})

test('an ADMIN session can create, see validation and have a 422 deletion refused', async ({ page }) => {
  let created: Record<string, unknown> | undefined
  await page.route('**/api/v1/categories**', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      return route.fulfill({ status: 200, json: { success: true, data: categoryPage } })
    }
    if (request.method() === 'POST') {
      created = request.postDataJSON() as Record<string, unknown>
      return route.fulfill({ status: 201, json: { success: true, data: { id: 9, category_name: created.category_name, created_at: '', updated_at: '', products: [] } } })
    }
    if (request.method() === 'DELETE') {
      return route.fulfill({ status: 422, json: { title: 'Business rule violation', detail: 'Category still has products', status: 422 } })
    }
    return route.continue()
  })
  await page.addInitScript((token) => {
    localStorage.setItem('nuxt-tutorial-token', token)
  }, adminToken())
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 200, json: { success: true, data: {} } }))

  await page.goto('/categories')
  await expect(page.getByText('Electronics')).toBeVisible()

  // Validation keeps an invalid draft from reaching the backend.
  await page.getByRole('button', { name: 'Create category' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('A')
  await dialog.getByRole('button', { name: 'Save category' }).click()
  await expect(dialog.getByText('Enter at least 2 characters')).toBeVisible()
  expect(created).toBeUndefined()
  await dialog.getByRole('button', { name: 'Cancel category form' }).click()

  // A 422 on deletion keeps the row and the confirmation dialog visible with the backend message.
  await page.getByRole('button', { name: 'Actions for Electronics' }).click()
  await page.getByText('Delete', { exact: true }).click()
  const confirm = page.getByRole('dialog')
  await confirm.getByRole('button', { name: 'Delete delete category' }).click()
  await expect(confirm.getByText('Category still has products')).toBeVisible()
  await confirm.getByRole('button', { name: 'Cancel delete category' }).click()
  await expect(page.getByRole('link', { name: 'Electronics' })).toBeVisible()
})
