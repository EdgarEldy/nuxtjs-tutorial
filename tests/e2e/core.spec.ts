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

test('keeps dashboard content clear of the app bar and navigation drawer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.route('**/api/v1/auth/me', route =>
    route.fulfill({ status: 200, json: { success: true, message: 'ok', data: {}, timestamp: '' } }),
  )
  await page.addInitScript(() => {
    const claims = { sub: 'alex', jti: 'layout-session', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
    const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    sessionStorage.setItem('nuxt-tutorial-token', `h.${payload}.s`)
  })
  await page.goto('/')
  const heading = page.getByRole('heading', { name: 'Dashboard', exact: true })
  const drawer = page.locator('.v-navigation-drawer')
  const appBar = page.locator('.v-app-bar')
  await expect(heading).toBeVisible()
  await expect.poll(async () => {
    const headingBox = await heading.boundingBox()
    const drawerBox = await drawer.boundingBox()
    if (!headingBox || !drawerBox) return -1
    return headingBox.x - (drawerBox.x + drawerBox.width)
  }).toBeGreaterThanOrEqual(0)
  await expect.poll(async () => {
    const headingBox = await heading.boundingBox()
    const appBarBox = await appBar.boundingBox()
    if (!headingBox || !appBarBox) return -1
    return headingBox.y - (appBarBox.y + appBarBox.height)
  }).toBeGreaterThanOrEqual(0)
  // The orders route now exists (feature/orders), so the dashboard's "View all" link is shown.
  await expect(page.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/orders')

  await page.getByRole('button', { name: 'Toggle navigation' }).click()
  await expect.poll(async () => (await heading.boundingBox())?.x).toBeLessThan(248)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(heading).toBeInViewport()
  await expect(page.getByText('Total Revenue')).toBeInViewport()
})

test('remote logout clears the matching persistent tab but not a temporary tab', async ({ page, context }) => {
  await context.route('**/api/v1/auth/me', route =>
    route.fulfill({ status: 200, json: { success: true, message: 'ok', data: {}, timestamp: '' } }),
  )
  await page.goto('/forbidden')
  const persistentToken = await page.evaluate(() => {
    const claims = { sub: 'alex', jti: 'persistent', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
    const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    const token = `h.${payload}.s`
    localStorage.setItem('nuxt-tutorial-token', token)
    return token
  })

  const persistentTab = await context.newPage()
  await persistentTab.goto('/')
  await expect(persistentTab.getByText('Administration')).toBeVisible()

  const temporaryTab = await context.newPage()
  await temporaryTab.addInitScript(() => {
    const claims = { sub: 'sam', jti: 'temporary', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 }
    const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    sessionStorage.setItem('nuxt-tutorial-token', `h.${payload}.s`)
    sessionStorage.setItem('nuxt-tutorial-session-mode', 'temporary')
  })
  await temporaryTab.goto('/')
  await expect(temporaryTab.getByText('Administration')).toBeVisible()

  await page.evaluate((token) => {
    if (localStorage.getItem('nuxt-tutorial-token') === token) localStorage.removeItem('nuxt-tutorial-token')
  }, persistentToken)
  await expect(persistentTab.getByText('Administration')).toHaveCount(0)
  await expect(persistentTab.getByRole('link', { name: 'Sign in' })).toBeVisible()
  await expect(temporaryTab.getByText('Administration')).toBeVisible()
})
