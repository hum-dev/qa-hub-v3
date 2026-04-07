import { Page } from '@playwright/test'

export const USERS = {
  admin:     { email: 'admin@qahub.dev',  name: 'Alex Admin' },
  tester:    { email: 'tester@qahub.dev', name: 'Taylor Tester' },
  developer: { email: 'dev@qahub.dev',    name: 'Dana Developer' },
}

export async function loginAs(page: Page, role: keyof typeof USERS) {
  await page.goto('/login')
  await page.fill('input[type="email"]', USERS[role].email)
  await page.click('button[type="submit"]')
  await page.waitForURL('/dashboard')
}
