/**
 * Test 4: Host changes step — participant sees new block; refresh preserves it.
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, joinAsParticipant, addBlock, saveBlockEditor } from './helpers'

test.describe('Host changes steps', () => {
  test('Participant receives step change without refresh; refreshing retains it', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtx = await browser.newContext()
    const participantPage = await participantCtx.newPage()

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Step Change Test — ${Date.now()}`)

      // Add two live blocks via the visual block picker
      const blocks: [string, string][] = [['Discussion', 'Блок 1 — Дискуссия'], ['Poll', 'Блок 2 — Опрос']]
      for (const [type, blockTitle] of blocks) {
        await addBlock(hostPage, 'live', type)
        await hostPage.fill('input[placeholder*="Например"]', blockTitle)
        await saveBlockEditor(hostPage)
        await hostPage.waitForTimeout(1000)
      }

      const { code } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)
      await joinAsParticipant(participantPage, code, 'Step Watcher')
      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      // Participant sees block 1
      await expect(participantPage.getByText('Блок 1 — Дискуссия')).toBeVisible({ timeout: 8000 })

      // Host goes to next block
      await hostPage.click('button:has-text("Вперёд")')
      await hostPage.waitForTimeout(500)

      // Participant automatically sees block 2
      await expect(participantPage.getByText('Блок 2 — Опрос')).toBeVisible({ timeout: 8000 })

      // Refresh participant page — still sees block 2
      await participantPage.reload()
      await expect(participantPage.getByText('Блок 2 — Опрос')).toBeVisible({ timeout: 8000 })
    } finally {
      await hostCtx.close()
      await participantCtx.close()
    }
  })
})
