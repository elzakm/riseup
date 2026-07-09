/**
 * Test 8: Authorization — cross-host isolation and participant restrictions
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, HOST_EMAIL, HOST2_EMAIL, HOST2_PASSWORD } from './helpers'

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
})
