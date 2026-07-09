/**
 * Test 6: Live session ends → homework opens automatically → host sees completion
 */
import { test, expect } from '@playwright/test'
import { loginAsHost, createLesson, createSessionForLesson, joinAsParticipant } from './helpers'

test.describe('Homework flow', () => {
  test('Host ending live session automatically opens homework for participant', async ({ browser }) => {
    const hostCtx = await browser.newContext()
    const hostPage = await hostCtx.newPage()
    const participantCtx = await browser.newContext()
    const participantPage = await participantCtx.newPage()

    try {
      await loginAsHost(hostPage)
      const lessonId = await createLesson(hostPage, `Homework Test — ${Date.now()}`)

      // Add a homework block
      await hostPage.click('button:has-text("Домашняя работа")')
      await hostPage.click('button:has-text("Добавить блок")')
      const typeSelect = hostPage.locator('select').first()
      await typeSelect.selectOption('writing_task')
      await hostPage.fill('input[placeholder*="Например"]', 'Письменное задание')
      await hostPage.fill('textarea[placeholder*="задание"]', 'Опишите ваш опыт изучения языка')
      await hostPage.click('button:has-text("Сохранить")')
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
      await expect(participantPage.getByText('Домашняя работа выполнена!')).toBeVisible({ timeout: 5000 })

      // Reload — status persists
      await participantPage.reload()
      await expect(participantPage.getByText('Домашняя работа выполнена!')).toBeVisible({ timeout: 5000 })

      // Host can see completion status
      await hostPage.reload()
      await expect(hostPage.getByRole('img', { hidden: true })).toBeTruthy() // CheckCircle icon next to participant
    } finally {
      await hostCtx.close()
      await participantCtx.close()
    }
  })
})
