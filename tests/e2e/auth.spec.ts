import { expect, test } from '@playwright/test'

const user = { id: 12, first_name: 'Alex', last_name: 'Lee', username: 'alex', email: 'alex@example.com', enabled: true, account_locked: false, roles: [] }

/**
 * Produces an unexpired fixture without requiring a real authentication backend.
 * @returns A compact token containing the documented claims.
 */
function token(): string {
  const claims = { sub: 'alex', jti: 'browser-auth', roles: ['ADMIN'], permissions: ['PRODUCT:READ'], exp: Math.floor(Date.now() / 1000) + 3600 }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return `h.${payload}.s`
}

test('login 401 stays inline and preserves the return URL', async ({ page }) => {
  await page.route('**/api/v1/auth/login', route => route.fulfill({
    status: 401, json: { title: 'Unauthorized', detail: 'Invalid credentials', status: 401 },
  }))
  await page.goto('/login?returnUrl=%2Fprofile')
  await page.getByLabel('Email').fill('alex@example.com')
  await page.getByLabel('Password', { exact: true }).fill('incorrect')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Invalid credentials' })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('returnUrl')).toBe('/profile')
})

test('login verifies the session before opening a protected profile', async ({ page }) => {
  let checks = 0
  await page.route('**/api/v1/auth/login', route => route.fulfill({
    status: 200, json: { success: true, data: { access_token: token(), refresh_token: 'unused', token_type: 'Bearer', expires_in: 3600 } },
  }))
  await page.route('**/api/v1/auth/me', (route) => {
    checks++
    return route.fulfill({ status: 200, json: { success: true, data: user } })
  })
  await page.goto('/login?returnUrl=%2Fprofile')
  await page.getByLabel('Email').fill('alex@example.com')
  await page.getByLabel('Password', { exact: true }).fill('example')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByText('Alex Lee')).toBeVisible()
  await expect(page.getByText('PRODUCT:READ')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible()
  expect(checks).toBeGreaterThanOrEqual(1)
})
