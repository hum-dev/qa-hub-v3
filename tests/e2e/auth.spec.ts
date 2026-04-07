import { test, expect } from '@playwright/test'
import { loginAs, USERS } from './helpers'

test.describe('Authentication', () => {
  test('redirects unauthenticated users to /login', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/)
  })

  test('admin can log in and see dashboard', async ({ page }) => {
    await loginAs(page, 'admin')
    await expect(page).toHaveURL('/dashboard')
    await expect(page.getByText('Welcome back')).toBeVisible()
  })

  test('tester can log in', async ({ page }) => {
    await loginAs(page, 'tester')
    await expect(page).toHaveURL('/dashboard')
  })

  test('developer can log in', async ({ page }) => {
    await loginAs(page, 'developer')
    await expect(page).toHaveURL('/dashboard')
  })

  test('admin sees Admin link in sidebar', async ({ page }) => {
    await loginAs(page, 'admin')
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible()
  })

  test('tester does not see Admin link in sidebar', async ({ page }) => {
    await loginAs(page, 'tester')
    await expect(page.getByRole('link', { name: 'Admin' })).not.toBeVisible()
  })

  test('non-admin redirected away from /admin', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/admin')
    await expect(page).not.toHaveURL('/admin')
  })

  test('sign out works', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.click('text=Taylor Tester')
    await page.click('text=Sign out')
    await expect(page).toHaveURL(/\/login/)
  })
})
