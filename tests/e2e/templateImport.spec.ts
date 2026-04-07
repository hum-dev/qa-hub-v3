import { test, expect } from '@playwright/test'
import { loginAs } from './helpers'
import * as path from 'path'
import * as fs from 'fs'
import * as XLSX from 'xlsx'

function createFixtureXlsx(filePath: string) {
  const data = [
    { Title: 'Fixture test 1', Steps: 'Step A\nStep B', Expected: 'Result A', Notes: 'smoke' },
    { Title: 'Fixture test 2', Steps: 'Step C', Expected: 'Result B', Notes: '' },
    { Title: 'Fixture test 3', Steps: 'Step D', Expected: 'Result C', Notes: 'regression' },
  ]
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'TestCases')
  XLSX.writeFile(wb, filePath)
}

test.describe('Template Import', () => {
  const fixturePath = path.join(__dirname, 'fixture-template.xlsx')

  test.beforeAll(() => { createFixtureXlsx(fixturePath) })
  test.afterAll(()  => { if (fs.existsSync(fixturePath)) fs.unlinkSync(fixturePath) })

  test('non-admin cannot see upload zone', async ({ page }) => {
    await loginAs(page, 'tester')
    await page.goto('/templates')
    await expect(page.getByText('Drag & drop a file here')).not.toBeVisible()
  })

  test('admin can see upload zone', async ({ page }) => {
    await loginAs(page, 'admin')
    await page.goto('/templates')
    await expect(page.getByText('Drag & drop a file here')).toBeVisible()
  })

  test('uploading xlsx shows column mapper', async ({ page }) => {
    if (process.env.CI && !process.env.AZURE_STORAGE_CONNECTION_STRING) {
      test.skip()
    }

    await loginAs(page, 'admin')
    await page.goto('/templates')

    // react-dropzone hides the input — use force:true to bypass visibility check
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles(fixturePath, { noWaitAfter: false })

    await expect(page.getByText('Map Columns')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('3 rows detected')).toBeVisible()
    await expect(page.getByText('Title')).toBeVisible()
  })

  test('column mapper has all four field dropdowns', async ({ page }) => {
    if (process.env.CI && !process.env.AZURE_STORAGE_CONNECTION_STRING) test.skip()

    await loginAs(page, 'admin')
    await page.goto('/templates')
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles(fixturePath, { noWaitAfter: false })
    await expect(page.getByText('Map Columns')).toBeVisible({ timeout: 15000 })

    // Field labels are lowercase in the UI
    await expect(page.getByText('title', { exact: true })).toBeVisible()
    await expect(page.getByText('description', { exact: true })).toBeVisible()
    await expect(page.getByText('steps', { exact: true })).toBeVisible()
    await expect(page.getByText('expected', { exact: true })).toBeVisible()
  })
})
