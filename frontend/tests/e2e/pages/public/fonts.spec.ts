import { test, expect } from '@playwright/test'

test.describe('Шрифты', () => {
  test('Inter загружен и используется на главной', async ({ page }) => {
    await page.goto('/')

    const interAvailable = await page.evaluate(async () => {
      // Ждём, пока браузер завершит загрузку шрифтов
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const fonts = (document as any).fonts as FontFaceSet | undefined
      if (fonts?.ready) {
        await fonts.ready
      }

      // Проверяем доступность семейства Inter
      // (для next/font/local имя семейства не обязано быть ровно "Inter",
      // но "Inter" должен быть доступен как лицо)
      return document.fonts.check('16px Inter')
    })

    // Если Inter по какой-то причине не загрузился,
    // браузер часто падает в системные шрифты вроде Arial.
    expect(interAvailable).toBeTruthy()

    const bodyFontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
    expect(bodyFontFamily.toLowerCase()).toContain('inter')
  })
})
