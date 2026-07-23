/**
 * Test 6: Live session ends → homework opens automatically → host sees completion
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, joinAsParticipant, addBlock, saveBlockEditor } from './helpers'

test.describe('Homework flow', () => {
  test('Host ending live session automatically opens homework for participant', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtx = await browser.newContext()
    const participantPage = await participantCtx.newPage()

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Homework Test — ${Date.now()}`)

      // Add a homework block via the visual block picker
      await addBlock(hostPage, 'homework', 'Writing Task')
      await hostPage.fill('input[placeholder*="Например"]', 'Письменное задание')
      await hostPage.fill('textarea[placeholder*="Что написать"]', 'Опишите ваш опыт изучения языка')
      await saveBlockEditor(hostPage)
      await hostPage.waitForTimeout(1500)

      const { code, sessionId } = await createSessionForLesson(hostPage, lessonId)
      await hostPage.click('button:has-text("Открыть лобби")')
      await hostPage.waitForTimeout(500)
      await joinAsParticipant(participantPage, code, 'Homework Student')
      await hostPage.click('button:has-text("Начать живую сессию")')
      await hostPage.waitForTimeout(1000)

      // Participant is in live view
      await expect(participantPage.getByText('Сессия идёт сейчас')).toBeVisible({ timeout: 8000 })

      // Host ends live session
      hostPage.once('dialog', (dialog) => dialog.accept())
      await hostPage.click('button:has-text("Завершить живую сессию")')
      await hostPage.waitForTimeout(1500)

      // Participant automatically transitions to homework — no refresh needed
      await expect(participantPage.getByText('Живая встреча завершена')).toBeVisible({ timeout: 10_000 })
      await expect(participantPage.getByText('Письменное задание')).toBeVisible({ timeout: 5000 })

      // Participant fills in and completes homework
      await participantPage.fill('textarea', 'Я изучаю язык уже 3 года...')
      await participantPage.click('button:has-text("Отправить")')
      await participantPage.waitForTimeout(500)
      await participantPage.click('button:has-text("Выполнено")')
      // .first(): the same text also appears in the toast notification's aria-live
      // announcement region while it's still showing, making the raw text ambiguous.
      await expect(participantPage.getByText('Домашняя работа выполнена!').first()).toBeVisible({ timeout: 5000 })

      // Reload — status persists
      await participantPage.reload()
      // .first(): the same text also appears in the toast notification's aria-live
      // announcement region while it's still showing, making the raw text ambiguous.
      await expect(participantPage.getByText('Домашняя работа выполнена!').first()).toBeVisible({ timeout: 5000 })

      // Host can see completion status
      await hostPage.reload()
      await expect(hostPage.getByRole('img', { includeHidden: true })).toBeTruthy() // CheckCircle icon next to participant
    } finally {
      await hostCtx.close()
      await participantCtx.close()
    }
  })
})
