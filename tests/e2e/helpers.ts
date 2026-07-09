import { type Page, expect } from '@playwright/test'

export const HOST_EMAIL = process.env.TEST_HOST_EMAIL ?? 'test-host@riseup.test'
export const HOST_PASSWORD = process.env.TEST_HOST_PASSWORD ?? 'testpassword123'
export const HOST2_EMAIL = process.env.TEST_HOST2_EMAIL ?? 'test-host2@riseup.test'
export const HOST2_PASSWORD = process.env.TEST_HOST2_PASSWORD ?? 'testpassword456'

export async function loginAsHost(page: Page, email = HOST_EMAIL, password = HOST_PASSWORD) {
  await page.goto('/login')
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.click('button[type="submit"]')
  await page.waitForURL('/dashboard', { timeout: 10_000 })
}

export async function createLesson(page: Page, title: string): Promise<string> {
  await page.goto('/lessons/new')
  await page.fill('#title', title)
  await page.click('button[type="submit"]')
  await page.waitForURL(/\/lessons\/[0-9a-f-]{36}$/, { timeout: 10_000 })
  return page.url().split('/').pop()!
}

export async function createSessionForLesson(page: Page, lessonId: string): Promise<{ code: string; sessionId: string }> {
  await page.goto(`/sessions/new?lesson=${lessonId}`)
  await page.click('button[type="submit"]')
  await page.waitForURL(/\/sessions\/[0-9a-f-]{36}$/, { timeout: 10_000 })
  const sessionId = page.url().split('/').pop()!
  const code = await page.locator('.font-mono.font-bold').first().textContent() ?? ''
  return { code: code.trim(), sessionId }
}

export async function joinAsParticipant(page: Page, code: string, name: string) {
  await page.goto(`/join/${code}`)
  await page.fill('#name', name)
  await page.click('button[type="submit"]')
  await page.waitForURL(/\/session\/[0-9a-f-]{36}$/, { timeout: 10_000 })
}
