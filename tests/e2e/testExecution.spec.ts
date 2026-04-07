import { test, expect } from '@playwright/test'
import { loginAs } from './helpers'

test.describe('Test Execution', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'tester')
  })

  test('tester can navigate to a module from projects', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page).toHaveURL(/\/projects\//)
    // Wait for modules to load dynamically before clicking
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page).toHaveURL(/\/modules\//, { timeout: 10000 })
  })

  test('module page shows test cases table', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page.getByRole('columnheader', { name: 'Test Case' })).toBeVisible({ timeout: 10000 })
  })

  test('Run button opens RunTestDialog', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    // Wait for test cases to load
    await expect(page.getByRole('columnheader', { name: 'Test Case' })).toBeVisible({ timeout: 10000 })
    await page.click('button:has-text("Run")', { index: 0 })
    await expect(page.getByText('Running test')).toBeVisible()
    await expect(page.getByText('Pass')).toBeVisible()
    await expect(page.getByText('Fail')).toBeVisible()
    await expect(page.getByText('Blocked')).toBeVisible()
  })

  test('tester can mark a test as PASS', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page.getByRole('columnheader', { name: 'Test Case' })).toBeVisible({ timeout: 10000 })
    await page.click('button:has-text("Run")', { index: 0 })
    await page.click('button:has-text("Pass")')
    await page.click('button:has-text("Save Result")')
    await expect(page.getByText('Test marked as PASS')).toBeVisible({ timeout: 10000 })
  })

  test('marking FAIL shows Log issue checkbox', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page.getByRole('columnheader', { name: 'Test Case' })).toBeVisible({ timeout: 10000 })
    await page.click('button:has-text("Run")', { index: 0 })
    await page.click('button:has-text("Fail")')
    await expect(page.getByText('Log an issue for this failure')).toBeVisible()
  })

  test('tester can add a new test case', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=E-Commerce Platform v2')
    await expect(page.getByText('Authentication')).toBeVisible({ timeout: 10000 })
    await page.click('text=Authentication')
    await expect(page.getByRole('columnheader', { name: 'Test Case' })).toBeVisible({ timeout: 10000 })
    await page.click('button:has-text("Add Test")')
    await page.fill('input[placeholder="Title"]', 'New E2E test case')
    await page.click('button:has-text("Add")')
    await expect(page.getByText('Test case added')).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('New E2E test case')).toBeVisible()
  })
})
