import { expect, test } from '@playwright/test'

// A user's own copy is optional. Only test it against a local build, offline.
if (process.env.BOOK_PATH && !process.env.CI && !process.env.CHECK_URL) {
  test('Пользовательская книга остаётся на устройстве после закрытия и запуска без сети', async ({
    page,
    context,
    baseURL,
  }) => {
    await page.goto('./')
    await page.getByRole('button', { name: 'Меню' }).click()
    await expect(page.getByText('Готово к чтению без сети')).toBeVisible({ timeout: 30000 })
    await page.getByRole('button', { name: 'Закрыть' }).click()
    await context.setOffline(true)
    await page.getByRole('button', { name: 'Настройки чтения' }).click()
    await page.locator('input[type=file]').setInputFiles(process.env.BOOK_PATH as string)
    await expect(page.locator('.sheet [role=status]')).toHaveText(/Подключены 15 икон/, {
      timeout: 20000,
    })
    await page.close()
    const tab = await context.newPage()
    await tab.goto(baseURL as string)
    await expect(tab.locator('.icon img')).toHaveAttribute('src', /^blob:/)
    await tab.locator('.memory').click()
    await expect(tab.locator('.story')).not.toBeEmpty()
    await tab.getByRole('button', { name: 'Закрыть' }).click()
    await tab.locator('.place').click()
    await expect
      .poll(() =>
        tab
          .locator('summary img')
          .evaluateAll(
            (nodes) =>
              nodes.filter(
                (image) =>
                  image instanceof HTMLImageElement &&
                  image.src.startsWith('blob:') &&
                  image.naturalWidth,
              ).length,
          ),
      )
      .toBe(15)
  })
}
