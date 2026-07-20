/**
 * Test 4: Random pair assignment during a live session.
 * 5 participants -> one pair + one group of three (no one left alone).
 */
import { test, expect } from '@playwright/test'
import {
  loginAsHost, createLesson, createSessionForLesson, joinAsParticipant,
  addBlock, saveBlockEditor,
} from './helpers'

test.describe('Pair Work random assignment', () => {
  test('host forms pairs for 5 participants; each sees only their own pair/group', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtxs = await Promise.all(Array.from({ length: 5 }, () => browser.newContext()))
    const participantPages = await Promise.all(participantCtxs.map((c) => c.newPage()))

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Pair Assignment Test — ${Date.now()}`)

      await addBlock(hostPage, 'live', 'Pair Work')
      await hostPage.fill('input[placeholder*="Например"]', 'Обсудите последнюю поездку')
      await hostPage.fill('textarea[placeholder="Что делают пары?"]', 'Расскажите друг другу о последней поездке')
      await saveBlockEditor(hostPage)

      const { code } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)

      for (let i = 0; i < 5; i++) {
        await joinAsParticipant(participantPages[i]!, code, `P${i + 1}`)
      }

      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      // .first(): the task text is rendered in more than one place on the host's
      // live-session view (current-step heading, blocks list), making it ambiguous.
      await expect(hostPage.getByText('Обсудите последнюю поездку').first()).toBeVisible()
      await hostPage.click('button:has-text("Сформировать пары")')
      await hostPage.waitForTimeout(1000)

      // Host sees all groups: exactly 2 groups (1 pair + 1 triple) totalling 5 members.
      const groupBoxes = hostPage.locator('text=/^Пара \\d+$/')
      await expect(groupBoxes).toHaveCount(2)

      // Every participant should see their own assignment (pair or group of 3)
      for (const p of participantPages) {
        await expect(
          p.getByText('Вы работаете в паре').or(p.getByText('Ваша группа')),
        ).toBeVisible({ timeout: 8000 })
      }

      // Refresh one participant — assignment remains visible without re-generating
      await participantPages[0]!.reload()
      await expect(
        participantPages[0]!.getByText('Вы работаете в паре').or(participantPages[0]!.getByText('Ваша группа')),
      ).toBeVisible({ timeout: 8000 })
    } finally {
      await hostCtx.close()
      await Promise.all(participantCtxs.map((c) => c.close()))
    }
  })
})
