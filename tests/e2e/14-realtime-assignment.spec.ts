/**
 * Test 7: Participant waiting on a Pair Work block before assignment
 * generation sees the update automatically — no manual refresh needed.
 */
import { test, expect } from '@playwright/test'
import {
  loginAsHost, createLesson, createSessionForLesson, joinAsParticipant,
  addBlock, saveBlockEditor,
} from './helpers'

test.describe('Realtime pair assignment update', () => {
  test('participant screen updates automatically when host generates pairs', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtxs = await Promise.all(Array.from({ length: 3 }, () => browser.newContext()))
    const participantPages = await Promise.all(participantCtxs.map((c) => c.newPage()))

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Realtime Assignment Test — ${Date.now()}`)

      await addBlock(hostPage, 'live', 'Pair Work')
      await hostPage.fill('input[placeholder*="Например"]', 'Живое распределение')
      await saveBlockEditor(hostPage)

      const { code } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)

      for (let i = 0; i < 3; i++) {
        await joinAsParticipant(participantPages[i]!, code, `RT${i + 1}`)
      }

      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      // Before generation: participant sees the "forming pairs" placeholder
      const watcher = participantPages[0]!
      await expect(watcher.getByText('Ведущий сейчас формирует пары…')).toBeVisible({ timeout: 8000 })

      // Host generates — participant updates without any reload call
      await hostPage.click('button:has-text("Сформировать пары")')

      await expect(watcher.getByText('Вы работаете в паре')).toBeVisible({ timeout: 10_000 })
    } finally {
      await hostCtx.close()
      await Promise.all(participantCtxs.map((c) => c.close()))
    }
  })
})
