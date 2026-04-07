import { test, expect } from '@playwright/test'
import { loginAs } from './helpers'

test.describe('Issue Logging', () => {
  test('issues page loads and shows filters', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/issues')
    await expect(page.getByPlaceholder('Search issues...')).toBeVisible()
    // Use aria-label to find the select elements (option text is hidden inside selects)
    await expect(page.getByLabel('Filter by severity')).toBeVisible()
    await expect(page.getByLabel('Filter by status')).toBeVisible()
  })

  test('seed issues are visible', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/issues')
    await expect(page.getByText('Login error message missing on Safari 17')).toBeVisible({ timeout: 10000 })
  })

  test('severity filter narrows results', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/issues')
    // Wait for issues to load first
    await expect(page.getByText('Login error message missing on Safari 17')).toBeVisible({ timeout: 10000 })
    // Select by aria-label
    await page.selectOption('[aria-label="Filter by severity"]', 'CRITICAL')
    await expect(page.getByText('Payment form loses state on browser back')).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('Login error message missing on Safari 17')).not.toBeVisible()
  })

  test('search narrows results', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/issues')
    await expect(page.getByText('Login error message missing on Safari 17')).toBeVisible({ timeout: 10000 })
    await page.fill('input[placeholder="Search issues..."]', 'Safari')
    await expect(page.getByText('Login error message missing on Safari 17')).toBeVisible()
    await expect(page.getByText('Payment form loses state')).not.toBeVisible()
  })

  test('developer can update issue status', async ({ page }) => {
    await loginAs(page, 'developer')
    await page.goto('/issues')
    // Wait for issues to load
    await expect(page.getByText('Login error message missing on Safari 17')).toBeVisible({ timeout: 10000 })
    // Status button is now click-based (not hover-based)
    const statusBtn = page.locator('button[aria-label^="Status:"]').first()
    await statusBtn.click()
    // Click IN_PROGRESS from the dropdown
    await page.getByRole('button', { name: 'IN PROGRESS' }).click()
    // Status should update
    await expect(page.getByText('IN PROGRESS').first()).toBeVisible({ timeout: 10000 })
  })

  test('module issues page shows split-pane view', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page).toHaveURL(/\/modules\//, { timeout: 10000 })
    await page.click('a:has-text("Issues")')
    await expect(page.getByText('Select an issue to view details')).toBeVisible({ timeout: 10000 })
  })

  test('clicking issue in module view shows detail and comments', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page).toHaveURL(/\/modules\//, { timeout: 10000 })
    await page.click('a:has-text("Issues")')
    await expect(page.getByText('Login error message missing on Safari 17')).toBeVisible({ timeout: 10000 })
    await page.click('text=Login error message missing on Safari 17')
    await expect(page.getByText('mentioned you', { exact: false })).toBeVisible({ timeout: 10000 })
  })
})
