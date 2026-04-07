import { test, expect, Browser } from '@playwright/test'
import { loginAs, USERS } from './helpers'

test.describe('@Mention Notifications', () => {
  test('notification bell is visible after login', async ({ page }) => {
    await loginAs(page, 'developer')
    // Bell button is in the navbar
    await expect(page.locator('header button').filter({ has: page.locator('svg') }).first()).toBeVisible()
  })

  test('developer has a seeded notification from tester mention', async ({ page }) => {
    await loginAs(page, 'developer')
    const bell = page.locator('header button').first()
    await bell.click()
    await expect(page.getByText('mentioned you', { exact: false })).toBeVisible({ timeout: 5000 })
  })

  test('adding a comment with @mention sends notification', async ({ browser }: { browser: Browser }) => {
    const testerCtx = await browser.newContext()
    const devCtx    = await browser.newContext()

    const testerPage = await testerCtx.newPage()
    const devPage    = await devCtx.newPage()

    await loginAs(devPage, 'developer')
    await loginAs(testerPage, 'tester')

    // Navigate to module issues
    await testerPage.goto('/projects')
    await testerPage.click('text=E-Commerce Platform v2')
    await expect(testerPage.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await testerPage.click('text=Authentication')
    await expect(testerPage).toHaveURL(/\/modules\//, { timeout: 10000 })
    await testerPage.click('a:has-text("Issues")')
    await expect(testerPage.getByText('Login error message missing on Safari 17')).toBeVisible({ timeout: 10000 })
    await testerPage.click('text=Login error message missing on Safari 17')

    // Post comment with @mention
    const timestamp = Date.now()
    const commentText = `@Dana Developer please check this fix — ref:${timestamp}`
    await testerPage.fill('textarea[placeholder*="comment"]', commentText)

    // Use aria-label="Send" (now added to the button)
    await testerPage.click('button[aria-label="Send"]')

    // Wait for comment to appear in the thread
    await expect(testerPage.getByText(`ref:${timestamp}`)).toBeVisible({ timeout: 8000 })

    // Developer checks notifications (reload to pick up any server-side ones)
    await devPage.reload()
    const bell = devPage.locator('header button').first()
    await bell.click()
    await expect(devPage.getByText('mentioned you', { exact: false })).toBeVisible({ timeout: 10000 })

    await testerCtx.close()
    await devCtx.close()
  })
})
