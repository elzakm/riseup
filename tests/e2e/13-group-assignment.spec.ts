/**
 * Test 6: Random group assignment — 10 participants, group size 4,
 * evenly distributed with no group of 1.
 */
import { test, expect } from '@playwright/test'
import {
  loginAsHost, createLesson, createSessionForLesson, joinAsParticipant,
  addBlock, saveBlockEditor,
} from './helpers'

test.describe('Group Work random assignment', () => {
  test('10 participants with group size 4 distribute evenly without a lone member', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtxs = await Promise.all(Array.from({ length: 10 }, () => browser.newContext()))
    const participantPages = await Promise.all(participantCtxs.map((c) => c.newPage()))

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Group Assignment Test — ${Date.now()}`)

      await addBlock(hostPage, 'live', 'Group Work')
      await hostPage.fill('input[placeholder*="Например"]', 'Групповая дискуссия')
      await saveBlockEditor(hostPage)

      const { code } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)

      for (let i = 0; i < 10; i++) {
        await joinAsParticipant(participantPages[i]!, code, `G${i + 1}`)
      }

      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      // Select group size 4 then generate
      await hostPage.click('button:text-is("4")')
      await hostPage.click('button:has-text("Сформировать группы")')
      await hostPage.waitForTimeout(1000)

      // 10 participants at target size 4 -> 3 groups (e.g. 4/3/3), never a lone member
      const groupBoxes = hostPage.locator('text=/^Группа \\d+$/')
      await expect(groupBoxes).toHaveCount(3)

      for (const p of participantPages) {
        await expect(p.getByText('Ваша группа')).toBeVisible({ timeout: 8000 })
      }
    } finally {
      await hostCtx.close()
      await Promise.all(participantCtxs.map((c) => c.close()))
    }
  })
})
