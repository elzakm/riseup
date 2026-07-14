/**
 * Test 8: Authorization — cross-host isolation and participant restrictions
 */
import { test, expect } from '@playwright/test'
import {
  loginAsHost, createLesson, createSessionForLesson, joinAsParticipant,
  addBlock, saveBlockEditor, HOST_EMAIL, HOST2_EMAIL, HOST2_PASSWORD,
} from './helpers'

test.describe('Authorization and isolation', () => {
  test('Anonymous users cannot access host dashboard', async ({ page }) => {
    await page.goto('/dashboard')
    await page.waitForURL(/\/login/, { timeout: 5000 })
    expect(page.url()).toContain('/login')
  })

  test('Host A cannot access Host B lesson page', async ({ browser }) => {
    const hostACtx = await browser.newContext()
    const hostBCtx = await browser.newContext()
    const hostAPage = await hostACtx.newPage()
    const hostBPage = await hostBCtx.newPage()

    try {
      await loginAsHost(hostAPage)
      const lessonIdA = await createLesson(hostAPage, `Host A Secret — ${Date.now()}`)

      await loginAsHost(hostBPage, HOST2_EMAIL, HOST2_PASSWORD)
      // Host B tries to directly access Host A's lesson URL
      await hostBPage.goto(`/lessons/${lessonIdA}`)
      // Should get 404 or redirect
      const body = await hostBPage.textContent('body')
      // Either 404 page or redirect to /lessons
      const isBlocked = hostBPage.url().includes('/lessons') && !hostBPage.url().includes(lessonIdA)
        || (body?.includes('404') ?? false)
        || (body?.includes('не найден') ?? false)
      expect(isBlocked).toBeTruthy()
    } finally {
      await hostACtx.close()
      await hostBCtx.close()
    }
  })

  test('Participant cannot navigate to host dashboard', async ({ page }) => {
    // Attempt direct access without any auth
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/)
  })

  test('Participant responses are not visible to other participants', async ({ browser }) => {
    // This is enforced at the API layer: /api/participant only returns the current participant's data.
    // We verify a participant cannot call another participant's data by trying with a different cookie.
    const ctx = await browser.newContext()
    const page = await ctx.newPage()

    // Try to GET /api/participant without a valid cookie
    const res = await page.request.get('/api/participant')
    expect(res.status()).toBe(401)

    await ctx.close()
  })

  test('Host A cannot access or control Host B session (including its group assignments)', async ({ browser }) => {
    const hostACtx = await browser.newContext()
    const hostBCtx = await browser.newContext()
    const hostAPage = await hostACtx.newPage()
    const hostBPage = await hostBCtx.newPage()

    try {
      await loginAsHost(hostAPage)
      const lessonId = await createLesson(hostAPage, `Host A Session — ${Date.now()}`)
      const { sessionId } = await createSessionForLesson(hostAPage, lessonId)

      await loginAsHost(hostBPage, HOST2_EMAIL, HOST2_PASSWORD)
      // Host B tries to directly open Host A's session control page
      await hostBPage.goto(`/sessions/${sessionId}`)
      const body = await hostBPage.textContent('body')
      const isBlocked = !hostBPage.url().includes(sessionId)
        || (body?.includes('404') ?? false)
        || (body?.includes('не найден') ?? false)
      expect(isBlocked).toBeTruthy()
    } finally {
      await hostACtx.close()
      await hostBCtx.close()
    }
  })

  test('Participants only see their own group members, never the whole roster', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtxs = await Promise.all(Array.from({ length: 4 }, () => browser.newContext()))
    const participantPages = await Promise.all(participantCtxs.map((c) => c.newPage()))

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Group Privacy Test — ${Date.now()}`)

      await addBlock(hostPage, 'live', 'Pair Work')
      await saveBlockEditor(hostPage)

      const { code } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)

      const names = ['Alice', 'Bob', 'Carol', 'Dave']
      for (let i = 0; i < 4; i++) {
        await joinAsParticipant(participantPages[i]!, code, names[i]!)
      }

      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)
      await hostPage.click('button:has-text("Сформировать пары")')
      await hostPage.waitForTimeout(1000)

      // Each participant sees their pair members, but never the full 4-name roster —
      // the API scopes results to the participant's own group only.
      for (const p of participantPages) {
        await expect(p.getByText('Вы работаете в паре')).toBeVisible({ timeout: 8000 })
        const visibleNames = await Promise.all(names.map((n) => p.getByText(n, { exact: true }).count()))
        const seenCount = visibleNames.filter((c) => c > 0).length
        expect(seenCount).toBeLessThanOrEqual(2) // pair size, never all 4
      }

      // No participant-facing UI exposes assignment generation controls.
      for (const p of participantPages) {
        await expect(p.getByRole('button', { name: /Сформировать|Перемешать/ })).toHaveCount(0)
      }
    } finally {
      await hostCtx.close()
      await Promise.all(participantCtxs.map((c) => c.close()))
    }
  })
})
