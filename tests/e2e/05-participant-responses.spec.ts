/**
 * Test 5: Participant responses persist
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, joinAsParticipant } from './helpers'

test.describe('Participant responses persist', () => {
  test('Responses survive page reload and are visible to host', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtx = await browser.newContext()
    const participantPage = await participantCtx.newPage()

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Response Persist — ${Date.now()}`)

      // Add a poll block to live phase
      await hostPage.click('button:has-text("Живая сессия")')
      await hostPage.click('button:has-text("Добавить блок")')
      // Select poll type
      const typeSelect = hostPage.locator('[id="type"], select').first()
      await typeSelect.selectOption('poll')
      await hostPage.fill('input[placeholder*="Например"]', 'Опрос')
      await hostPage.fill('textarea[placeholder*="Вопрос"]', 'Какой ваш любимый способ учить язык?')
      await hostPage.fill('textarea[placeholder*="Вариант"]', 'Книги\nФильмы\nРазговорный клуб')
      await hostPage.click('button:has-text("Сохранить")')
      await hostPage.waitForTimeout(1500)

      const { code, sessionId } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)
      await joinAsParticipant(participantPage, code, 'Response Tester')
      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      // Participant sees poll and selects an option
      await participantPage.click('button:has-text("Фильмы")', { timeout: 8000 })
      await participantPage.click('button:has-text("Отправить")')
      await expect(participantPage.getByText('Ответ сохранён')).toBeVisible({ timeout: 5000 })

      // Reload participant page — response indicator still shown
      await participantPage.reload()
      await expect(participantPage.getByText('Ответ сохранён')).toBeVisible({ timeout: 5000 })

      // Host navigates to responses page
      await hostPage.goto('/responses')
      await expect(hostPage.getByText('Фильмы')).toBeVisible({ timeout: 5000 })
    } finally {
      await hostCtx.close()
      await participantCtx.close()
    }
  })
})
