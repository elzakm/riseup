/**
 * Test 1: Block picker — visual constructor, English names, persistence.
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, switchPhaseTab, addBlock, saveBlockEditor } from './helpers'

test.describe('Block picker', () => {
  test('shows English block names, categorized, filterable by phase, and persists an added block', async ({ page }) => {
    await loginAsHost(page)
    const title = `Block Picker Test — ${Date.now()}`
    await createLesson(page, title)

    await switchPhaseTab(page, 'live')
    await page.click('button:has-text("Добавить блок")')

    // Live filter (default when opened from the "Живая сессия" tab) shows
    // the interactive, live-only block types.
    for (const name of ['Poll', 'Discussion', 'Pair Work', 'Group Work', 'Word Challenge', 'Icebreaker']) {
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible()
    }

    // Switching the in-modal phase filter to Homework reveals homework-only types.
    // Scoped to the dialog: the underlying page has its own same-labelled phase
    // tab sitting behind the modal overlay, which a bare text selector would also match.
    const dialog = page.locator('[role="dialog"]')
    await dialog.getByRole('button', { name: 'Домашняя работа' }).click()
    for (const name of ['Reflection', 'Writing Task']) {
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible()
    }

    // Switch back to Live and add Poll in 1 click via the quick-add chip.
    await dialog.getByRole('button', { name: 'Живая сессия' }).click()
    await dialog.getByRole('button', { name: 'Poll', exact: true }).click()

    // Block was created, saved to the DB, and its editor opened automatically.
    await expect(page.getByRole('heading', { name: 'Редактировать блок' })).toBeVisible()
    await expect(page.getByText('Poll', { exact: true }).first()).toBeVisible()
    await saveBlockEditor(page)

    // Persists after refresh
    await page.reload()
    await switchPhaseTab(page, 'live')
    await expect(page.getByText('Poll', { exact: true }).first()).toBeVisible()
  })

  test('host can add a second block via the card "Добавить" button (not just quick-add)', async ({ page }) => {
    await loginAsHost(page)
    const title = `Block Card Add Test — ${Date.now()}`
    await createLesson(page, title)

    await addBlock(page, 'homework', 'Writing Task')
    await expect(page.getByRole('heading', { name: 'Редактировать блок' })).toBeVisible()
    await saveBlockEditor(page)

    await page.reload()
    await switchPhaseTab(page, 'homework')
    await expect(page.getByText('Writing Task', { exact: true }).first()).toBeVisible()
  })
})
