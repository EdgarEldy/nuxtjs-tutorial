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

test('login without a return URL opens the dashboard', async ({ page }) => {
  await page.route('**/api/v1/auth/login', route => route.fulfill({
    status: 200, json: { success: true, data: { access_token: token(), refresh_token: 'unused', token_type: 'Bearer', expires_in: 3600 } },
  }))
  await page.route('**/api/v1/auth/me', route =>
    route.fulfill({ status: 200, json: { success: true, data: user } }),
  )
  await page.goto('/login')
  await page.getByLabel('Email').fill('alex@example.com')
  await page.getByLabel('Password', { exact: true }).fill('example')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
})

test('verification failure clears the new session without opening private data', async ({ page }) => {
  await page.route('**/api/v1/auth/login', route => route.fulfill({
    status: 200, json: { success: true, data: { access_token: token(), refresh_token: 'unused', token_type: 'Bearer', expires_in: 3600 } },
  }))
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 401, json: { detail: 'Expired session' } }))
  await page.goto('/login?returnUrl=%2Fprofile')
  await page.getByLabel('Email').fill('alex@example.com')
  await page.getByLabel('Password', { exact: true }).fill('example')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Session verification failed. Please sign in again.')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
  expect(await page.evaluate(() => localStorage.getItem('nuxt-tutorial-token'))).toBeNull()
  await expect(page.getByText('Alex Lee')).toHaveCount(0)
})

test('protected profile HTML does not contain browser credentials or profile data', async ({ request }) => {
  const response = await request.get('/profile')
  expect(response.ok()).toBe(true)
  const html = await response.text()
  expect(html).not.toContain('alex@example.com')
  expect(html).not.toContain('browser-auth')
  expect(html).not.toContain('Alex Lee')
})
