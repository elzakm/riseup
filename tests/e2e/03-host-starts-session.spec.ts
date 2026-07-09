/**
 * Test 3: Host starts live session — participant sees it in real time
 */
import { test, expect, type Browser } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, joinAsParticipant } from './helpers'

test.describe('Host starts live session', () => {
  test('Participant automatically sees "Сессия идёт сейчас" without refresh', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtx = await browser.newContext()
    const participantPage = await participantCtx.newPage()

    try {
      // Host setup
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Live Session Test — ${Date.now()}`)
      // Add a live step
      await hostPage.click('button:has-text("Живая сессия")')
      await hostPage.click('button:has-text("Добавить блок")')
      await hostPage.fill('input[placeholder*="Например"]', 'Дискуссия')
      await hostPage.click('button:has-text("Сохранить")')
      await hostPage.waitForTimeout(1500)

      const { code, sessionId } = await createSessionForLesson(hostPage, lessonId)
      // Open lobby
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(1000)

      // Participant joins
      await joinAsParticipant(participantPage, code, 'Test Participant')
      await expect(participantPage.getByText('Вы подключены к сессии')).toBeVisible()

      // Host starts live session
      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(500)

      // Participant should automatically see live indicator (no manual refresh)
      await expect(participantPage.getByText('Сессия идёт сейчас')).toBeVisible({ timeout: 10_000 })

      // Participant sees the live block
      await expect(participantPage.getByText('Дискуссия')).toBeVisible({ timeout: 5_000 })
    } finally {
      await hostCtx.close()
      await participantCtx.close()
    }
  })
})
