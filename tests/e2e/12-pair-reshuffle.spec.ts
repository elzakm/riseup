/**
 * Test 5: Reshuffling pairs creates a new version and keeps history,
 * while participants automatically see the newly active assignment.
 */
import { test, expect } from '@playwright/test'
import {
  loginAsHost, createLesson, createSessionForLesson, joinAsParticipant,
  addBlock, saveBlockEditor,
} from './helpers'

test.describe('Pair Work reshuffle', () => {
  test('reshuffling creates a new version and keeps the old one in history', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtxs = await Promise.all(Array.from({ length: 4 }, () => browser.newContext()))
    const participantPages = await Promise.all(participantCtxs.map((c) => c.newPage()))

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Pair Reshuffle Test — ${Date.now()}`)

      await addBlock(hostPage, 'live', 'Pair Work')
      await hostPage.fill('input[placeholder*="Например"]', 'Пары для беседы')
      await saveBlockEditor(hostPage)

      const { code, sessionId } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)

      for (let i = 0; i < 4; i++) {
        await joinAsParticipant(participantPages[i]!, code, `R${i + 1}`)
      }

      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      await hostPage.click('button:has-text("Сформировать пары")')
      await hostPage.waitForTimeout(1000)
      await expect(hostPage.getByText('версия 1')).toBeVisible()

      // Button label switches to "reshuffle" once an assignment exists
      await expect(hostPage.getByRole('button', { name: 'Перемешать пары' })).toBeVisible()
      await hostPage.click('button:has-text("Перемешать пары")')
      await hostPage.waitForTimeout(1000)
      await expect(hostPage.getByText('версия 2')).toBeVisible()

      // Participants automatically see the newly active assignment
      for (const p of participantPages) {
        await expect(p.getByText('Вы работаете в паре')).toBeVisible({ timeout: 8000 })
      }

      // End the live session and check the assignment history on the session
      // history page: both versions must remain, nothing gets deleted.
      hostPage.once('dialog', (d) => d.accept())
      await hostPage.click('button:has-text("Завершить живую сессию")')
      await hostPage.waitForTimeout(500)
      hostPage.once('dialog', (d) => d.accept())
      await hostPage.click('button:has-text("Завершить сессию")')
      await hostPage.waitForTimeout(500)

      await hostPage.goto(`/history/${sessionId}`)
      await expect(hostPage.getByText('История распределений (пары/группы)')).toBeVisible()
      await expect(hostPage.getByText('Версия 1')).toBeVisible()
      await expect(hostPage.getByText('Версия 2')).toBeVisible()
      await expect(hostPage.getByText('1 переформирований')).toBeVisible()
    } finally {
      await hostCtx.close()
      await Promise.all(participantCtxs.map((c) => c.close()))
    }
  })
})
