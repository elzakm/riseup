/**
 * Test 5: Participant responses persist
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, joinAsParticipant, addBlock, saveBlockEditor } from './helpers'

test.describe('Participant responses persist', () => {
  test('Responses survive page reload and are visible to host', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtx = await browser.newContext()
    const participantPage = await participantCtx.newPage()

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Response Persist — ${Date.now()}`)

      // Add a poll block to live phase via the visual block picker
      await addBlock(hostPage, 'live', 'Poll')
      await hostPage.fill('input[placeholder*="Например"]', 'Опрос')
      await hostPage.fill('input[placeholder="Вопрос опроса"]', 'Какой ваш любимый способ учить язык?')
      const options = hostPage.locator('input[placeholder="Вариант ответа"]')
      await options.nth(0).fill('Книги')
      await options.nth(1).fill('Фильмы')
      await options.nth(2).fill('Разговорный клуб')
      await saveBlockEditor(hostPage)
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
      // .first(): the same text also appears in the toast notification's aria-live
      // announcement region while it's still showing, making the raw text ambiguous.
      await expect(participantPage.getByText('Ответ сохранён').first()).toBeVisible({ timeout: 5000 })

      // Reload participant page — response indicator still shown
      await participantPage.reload()
      // .first(): the same text also appears in the toast notification's aria-live
      // announcement region while it's still showing, making the raw text ambiguous.
      await expect(participantPage.getByText('Ответ сохранён').first()).toBeVisible({ timeout: 5000 })

      // Host navigates to responses page
      // .first(): /responses lists history across all of this host's recent
      // sessions, so a repeat run of this same test (or a real host reusing
      // the same poll option) can legitimately produce more than one match.
      await hostPage.goto('/responses')
      await expect(hostPage.getByText('Фильмы').first()).toBeVisible({ timeout: 10000 })
    } finally {
      await hostCtx.close()
      await participantCtx.close()
    }
  })
})
