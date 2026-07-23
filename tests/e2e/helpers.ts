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
  // 20s, not 10s: this is the first navigation many tests make, and in `next dev`
  // (not present in a production build) an as-yet-uncompiled route can take a
  // cold-compile hit on top of the actual redirect before the URL/load event lands.
  await page.waitForURL('/dashboard', { timeout: 20_000 })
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

const PHASE_LABEL = { prepare: 'Подготовка', live: 'Живая сессия', homework: 'Домашняя работа' } as const
export type Phase = keyof typeof PHASE_LABEL

export async function switchPhaseTab(page: Page, phase: Phase) {
  await page.click(`button:has-text("${PHASE_LABEL[phase]}")`)
}

// Opens the visual block picker for the given phase and adds a block by its
// English name (matches the "Добавить <Name>" aria-label on each card).
// The block's edit panel opens automatically after this resolves.
export async function addBlock(page: Page, phase: Phase, englishName: string) {
  await switchPhaseTab(page, phase)
  await page.click('button:has-text("Добавить блок")')
  await page.getByRole('button', { name: `Добавить ${englishName}`, exact: true }).click()
}

export async function saveBlockEditor(page: Page) {
  await page.click('button:has-text("Сохранить")')
  await page.waitForTimeout(800)
}
