/**
 * Test 7: Session history remains correct even after lesson is edited
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, addBlock } from './helpers'

test.describe('Session history is immutable', () => {
  test('Editing the original lesson does not change the completed session snapshot', async ({ page }) => {
    await loginAsHost(page)

    const originalTitle = `History Snapshot Test — ${Date.now()}`
    const lessonId = await createLesson(page, originalTitle)

    // Add a live block via the visual block picker (this test predates it and
    // never selected a block type, so the title input never appeared)
    await addBlock(page, 'live', 'Discussion')
    await page.fill('input[placeholder*="Например"]', 'Original Block Title')
    await page.click('button:has-text("Сохранить")')
    await page.waitForTimeout(1500)

    // Create and complete a session
    const { sessionId } = await createSessionForLesson(page, lessonId)
    await page.click('button:has-text("Открыть лобби")')
    await page.waitForTimeout(500)
    await page.click('button:has-text("Начать живую сессию")')
    await page.waitForTimeout(500)
    page.once('dialog', (d) => d.accept())
    await page.click('button:has-text("Завершить живую сессию")')
    await page.waitForTimeout(500)
    page.once('dialog', (d) => d.accept())
    await page.click('button:has-text("Завершить сессию")')
    await page.waitForTimeout(1000)

    // Now edit the original lesson title
    await page.goto(`/lessons/${lessonId}`)
    const titleInput = page.locator('input').first()
    await titleInput.fill('CHANGED TITLE — should not affect history')
    await page.waitForTimeout(2000) // autosave

    // Open session history — snapshot title should be original
    // .first(): the title is rendered in more than one place on this page
    // (page heading plus the embedded lesson-snapshot card).
    await page.goto(`/history/${sessionId}`)
    await expect(page.getByText(originalTitle).first()).toBeVisible()
    // The changed title should NOT appear in the snapshot
    await expect(page.getByText('CHANGED TITLE')).not.toBeVisible()
    // Responses, participants, words all still present (not deleted)
    await expect(page.getByText('Урок на момент сессии')).toBeVisible()
  })
})
