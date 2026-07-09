/**
 * Test 2: Lesson blocks persist through reload
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson } from './helpers'

test.describe('Lesson blocks persist', () => {
  test('Blocks survive page reload', async ({ page }) => {
    await loginAsHost(page)
    const title = `Block Persist Test — ${Date.now()}`
    const lessonId = await createLesson(page, title)

    // Add a prepare block
    await page.click('button:has-text("Добавить блок")')
    await page.getByRole('combobox').selectOption('question')  // type selector
    await page.fill('input[placeholder*="Например"]', 'Блок подготовки 1')
    await page.fill('textarea', 'Инструкция для участника')
    await page.click('button:has-text("Сохранить")')
    await page.waitForTimeout(1500)

    // Switch to live tab and add a live block
    await page.click('button:has-text("Живая сессия")')
    await page.click('button:has-text("Добавить блок")')
    await page.fill('input[placeholder*="Например"]', 'Живой блок 1')
    await page.click('button:has-text("Сохранить")')
    await page.waitForTimeout(1500)

    // Reload and verify blocks still exist
    await page.reload()
    await expect(page.getByText('Блок подготовки 1')).toBeVisible()
    await page.click('button:has-text("Живая сессия")')
    await expect(page.getByText('Живой блок 1')).toBeVisible()
  })
})
