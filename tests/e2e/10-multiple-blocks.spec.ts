/**
 * Test 3: Adding multiple blocks never overwrites another block.
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, addBlock, saveBlockEditor, switchPhaseTab } from './helpers'

test.describe('Multiple blocks coexist', () => {
  test('Poll, Discussion, and Pair Work all persist independently after reload', async ({ page }) => {
    await loginAsHost(page)
    await createLesson(page, `Multi Block Test — ${Date.now()}`)

    await addBlock(page, 'live', 'Poll')
    await page.fill('input[placeholder*="Например"]', 'Наш опрос')
    await saveBlockEditor(page)

    await addBlock(page, 'live', 'Discussion')
    await page.fill('input[placeholder*="Например"]', 'Наша дискуссия')
    await saveBlockEditor(page)

    await addBlock(page, 'live', 'Pair Work')
    await page.fill('input[placeholder*="Например"]', 'Наша парная работа')
    await saveBlockEditor(page)

    await page.reload()
    await switchPhaseTab(page, 'live')

    await expect(page.getByText('Наш опрос')).toBeVisible()
    await expect(page.getByText('Наша дискуссия')).toBeVisible()
    await expect(page.getByText('Наша парная работа')).toBeVisible()

    // Each block kept its own type badge — none overwrote another's type.
    // Scoped per-row: the page also has its own always-visible quick-add chips
    // with the same block-type labels, which a bare page-wide text match would also hit.
    const rows = page.locator('div.bg-white.border.rounded-xl')
    await expect(rows).toHaveCount(3)
    await expect(rows.filter({ hasText: 'Наш опрос' })).toContainText('Poll')
    await expect(rows.filter({ hasText: 'Наша дискуссия' })).toContainText('Discussion')
    await expect(rows.filter({ hasText: 'Наша парная работа' })).toContainText('Pair Work')
  })
})
