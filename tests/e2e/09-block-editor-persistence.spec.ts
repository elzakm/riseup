/**
 * Test 2: Type-specific block editor — friendly Poll form, no raw JSON,
 * edits persist through a reload.
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, addBlock, saveBlockEditor, switchPhaseTab } from './helpers'

test.describe('Type-specific block editor', () => {
  test('editing Poll question and options persists after reload', async ({ page }) => {
    await loginAsHost(page)
    await createLesson(page, `Poll Editor Test — ${Date.now()}`)

    await addBlock(page, 'live', 'Poll')

    await page.fill('input[placeholder="Вопрос опроса"]', 'Какой ваш любимый способ учить язык?')
    const options = page.locator('input[placeholder="Вариант ответа"]')
    await options.nth(0).fill('Книги')
    await options.nth(1).fill('Фильмы')
    await options.nth(2).fill('Разговорный клуб')
    await saveBlockEditor(page)

    await page.reload()
    await switchPhaseTab(page, 'live')
    await page.getByRole('button', { name: 'Редактировать блок' }).first().click()

    await expect(page.locator('input[placeholder="Вопрос опроса"]')).toHaveValue('Какой ваш любимый способ учить язык?')
    const reopenedOptions = page.locator('input[placeholder="Вариант ответа"]')
    await expect(reopenedOptions.nth(0)).toHaveValue('Книги')
    await expect(reopenedOptions.nth(1)).toHaveValue('Фильмы')
    await expect(reopenedOptions.nth(2)).toHaveValue('Разговорный клуб')
  })
})
