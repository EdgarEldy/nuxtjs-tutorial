import { expect, test } from '@playwright/test'

test('shows the access denied state inside the shared shell', async ({ page }) => {
  await page.goto('/forbidden')
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible()
  await expect(page.getByText('ShopAdmin')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Categories' })).toBeVisible()
})

test('redirects an anonymous dashboard visit to login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login\?returnUrl=/)
  expect(new URL(page.url()).searchParams.get('returnUrl')).toBe('/')
})

test('verifies a restored session before showing the dashboard', async ({ page }) => {
  let checks = 0
  await page.route('**/api/v1/auth/me', async (route) => {
    checks += 1
    await route.fulfill({ status: 200, json: { success: true, message: 'ok', data: {}, timestamp: '' } })
  })
  await page.addInitScript(() => {
    const claims = { sub: 'alex', jti: 'browser-session', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
    const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    localStorage.setItem('nuxt-tutorial-token', `h.${payload}.s`)
  })
  await page.goto('/')
  await expect(page.getByText(/demo data:.*not live store data/i)).toBeVisible()
  await expect(page.getByText('Administration')).toBeVisible()
  expect(checks).toBe(1)
})
