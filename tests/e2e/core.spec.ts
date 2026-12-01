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
