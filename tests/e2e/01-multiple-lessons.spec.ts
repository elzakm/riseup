/**
 * Test 1: Multiple lessons persist independently
 * Verifies: creating lessons, persistence after reload, isolation between lessons.
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson } from './helpers'

test.describe('Multiple lessons persist', () => {
  test('Creating two lessons does not overwrite each other', async ({ page }) => {
    await loginAsHost(page)

    const titleA = `Lesson A — ${Date.now()}`
    const titleB = `Lesson B — ${Date.now()}`

    const idA = await createLesson(page, titleA)
    const idB = await createLesson(page, titleB)

    expect(idA).not.toEqual(idB)

    // Both appear in the lesson list
    await page.goto('/lessons')
    await expect(page.getByText(titleA)).toBeVisible()
    await expect(page.getByText(titleB)).toBeVisible()

    // After reload, both still appear
    await page.reload()
    await expect(page.getByText(titleA)).toBeVisible()
    await expect(page.getByText(titleB)).toBeVisible()

    // Editing lesson B does not change lesson A
    await page.goto(`/lessons/${idB}`)
    const inputB = page.locator('input[class*="font-semibold"]').first()
    await inputB.fill('Lesson B — EDITED')
    await page.waitForTimeout(2000) // Wait for autosave debounce

    await page.goto(`/lessons/${idA}`)
    await expect(page.locator('input').first()).toHaveValue(titleA)

    // Archiving lesson B does not affect lesson A
    await page.goto('/lessons')
    const lessonBRow = page.locator(`[href="/lessons/${idB}"]`).locator('..').locator('..')
    const moreBtn = lessonBRow.locator('button[aria-label="Действия"]')
    await moreBtn.click()
    await page.getByText('В архив').click()
    await page.waitForTimeout(1000)

    // Lesson A still active
    await expect(page.getByText(titleA)).toBeVisible()
    // Lesson B is in archived section
    await expect(page.getByText('В архиве')).toBeVisible()
  })
})
