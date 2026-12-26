import { expect, type Page, test } from '@playwright/test'

const dialog = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string | RegExp) =>
  dialog(page).getByRole('button', { name, exact: typeof name === 'string' })
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('theotokos:reader:v1'))
const position = (page: Page) => page.locator('dialog [aria-current=step]')
const selected = (page: Page) => page.locator('dialog [aria-current=true]')

test('Два равных варианта до выбора, текущее место и безопасное продолжение после сравнения', async ({
  page,
}) => {
  await page.goto('./')
  const book = page.locator('main .book-choice')
  await expect(book.locator('[aria-current]')).toHaveCount(0)
  await expect(book).toContainText('Отче наш → Милосердия двери')
  await expect(book).toContainText('Богородице Дево × 10')
  const shared = 'Отче наш, Милосердия двери, молитва за духовного отца'
  const hymn = 'Песнопение и прошение'
  await expect(book.locator('.prayer-block')).toHaveText([
    `1${shared}`,
    `2${hymn}`,
    `1${hymn}`,
    `2${shared}`,
  ])
  await book.getByRole('button').first().click()
  await expect(dialog(page).getByRole('listitem')).toHaveText([
    'Богородице Дево × 10',
    'Отче наш',
    'Милосердия двери',
    'За духовного отца',
    'Песнопение десятка',
    'Прошение десятка',
  ])
  await button(page, 'Начать правило').click()
  const jump = page.locator('.place')
  await jump.click()
  await expect(dialog(page)).toHaveAccessibleName('Десятки и молитвы')
  await expect(position(page)).toHaveText('Отче наш')
  await position(page).click()
  for (let n = 0; n < 8; n++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('.counter')).toHaveText('Молитва 7 из 10')
  const old = await stored(page)
  await jump.click()
  await expect(dialog(page).locator('.reading-place')).toContainText('Десяток 1 из 15 · Богородице Дево')
  await expect(dialog(page).locator('.current-bead')).toHaveText('Молитва 7 из 10')
  await expect(position(page)).toHaveText('Богородице Дево × 10')
  await expect(button(page, /^Сначала «Отче наш»/)).toHaveCount(0)
  await button(page, 'Сменить порядок').click()
  await expect(selected(page)).toHaveCount(1)
  await expect(selected(page)).toContainText('Выбран')
  await button(page, /^Сначала песнопение/).click()
  await expect(dialog(page).getByRole('listitem')).toHaveText([
    'Богородице Дево × 10',
    'Песнопение десятка',
    'Прошение десятка',
    'Отче наш',
    'Милосердия двери',
    'За духовного отца',
  ])
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Начать правило').click()
  await button(page, 'Назад').click()
  await selected(page).click()
  await button(page, 'Продолжить').click()
  expect(await stored(page)).toBe(old)
  await page.reload()
  await expect(page.locator('.counter')).toHaveText('Молитва 7 из 10')
  for (let n = 0; n < 4; n++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('.rubric')).toHaveText('Отче наш')
})

test('Клавиши работают с момента появления восстановленного счётчика', async ({ page }) => {
  await page.goto('./')
  await page.locator('main .book-choice button').first().click()
  await button(page, 'Начать правило').click()
  for (let n = 0; n < 8; n++) await page.keyboard.press('ArrowRight')
  const counter = page.locator('.counter')
  await expect(counter).toHaveText('Молитва 7 из 10')

  // Send the first key in the same turn that exposes the counter, before a later effect can run.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.counter')) return
      observer.disconnect()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }))
    })
    observer.observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(counter).toHaveText('Молитва 8 из 10')
  await page.keyboard.press('ArrowRight')
  await expect(counter).toHaveText('Молитва 9 из 10')
  await page.keyboard.press('ArrowRight')
  await expect(counter).toHaveText('Молитва 10 из 10')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.rubric')).toHaveText('Отче наш')
})

test('У остальных порядков видны отличия и исключения до начала, а тексты и источник раскрываются отдельно', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Другие порядки чтения' }).click()
  const plans = dialog(page).locator('.plan-choice')
  await expect(plans).toHaveCount(5)
  const rows = [
    'Отче наш → Богородице Дево × 10 → Песнопение десятка → Милосердия двери → Прошение десятка',
    'Отче наш → Богородице Дево × 10 → Песнопение десятка → Прошение десятка → Милосердия двери',
    'Богородице Дево × 10 → Отче наш → Милосердия двери',
    'Богородице Дево × 10 → Прошение десятка',
    'Богородице Дево × 10 → Песнопение десятка → Прошение десятка',
  ]
  for (const [i, row] of rows.entries()) {
    await expect(
      plans
        .nth(i)
        .locator('.order-line')
        .filter({ hasText: /^Десяток/ }),
    ).toHaveText(`Десяток ${row}`)
    await plans.nth(i).click()
    const outline = dialog(page).locator('.outline')
    expect((await outline.locator('li').allTextContents()).join(' → ')).toBe(row)
    if (i < 2)
      await expect(outline.locator('.exception')).toContainText(/Десяток 4 из 15.*Достойно есть/)
    if (i === 3)
      await expect(outline.locator('.exception')).toContainText(/Десяток 13 из 15.*Сердце чисто/)
    if (i === 4) await expect(outline).toContainText('Отче наш → Милосердия двери → За духовного отца')
    const summary = dialog(page).getByText('Все тексты молитв', { exact: true })
    await summary.click()
    const first = dialog(page).locator('.order details > details').first()
    const marker = () =>
      first
        .locator('summary')
        .first()
        .evaluate((el) => getComputedStyle(el, '::after').content)
    expect(await marker()).toContain('+')
    await first.locator('summary').first().click()
    expect(await marker()).toContain('−')
    await first.locator('.sample summary').first().click()
    await expect(first.locator('.written').first()).toBeVisible()
    await summary.click()
    await dialog(page).getByText('Об этом порядке', { exact: true }).click()
    await expect(dialog(page).getByRole('link', { name: 'Источник порядка' })).toHaveAttribute(
      'href',
      /^https:/,
    )
    expect(await dialog(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await button(page, 'Назад').click()
  }
  await expect(selected(page)).toHaveCount(0)
  expect(await stored(page)).toBeNull()
})

test('Изменённая копия с тем же именем и id не подменяет начатый порядок', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Другие порядки чтения' }).click()
  await button(page, /^На Канавке/).click()
  await button(page, 'Создать свою копию').click()
  await button(page, 'Сохранить последование').click()
  await button(page, 'Начать правило').click()
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await page.locator('.place').click()
  await button(page, 'Сменить порядок').click()
  await selected(page).click()
  await button(page, 'Изменить').click()
  await button(page, 'Изменить только этот десяток').click()
  await button(page, 'Выше · Отче наш').last().click()
  await button(page, 'Сохранить последование').click()
  await expect(button(page, 'Продолжить')).toHaveCount(0)
  await expect(dialog(page).locator('.exception')).toContainText('Отче наш → Богородице Дево × 10')
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Начать правило').click()
  await button(page, 'Назад').click()
  await expect(selected(page)).toHaveCount(0)
  await expect(button(page, /^Моё последование/)).toContainText('Новая версия')
  await button(page, 'Продолжить').click()
  await page.reload()
  await expect(page.locator('.counter')).toHaveText('Молитва 7 из 10')
  await page.locator('.place').click()
  await button(page, 'Сменить порядок').click()
  await button(page, /^Моё последование/).click()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Начать правило').click()
  await expect(page.locator('.rubric')).toHaveText('Отче наш')
})

test('Продолжение из выбора порядка открывает именно показанное правило после смены в соседней вкладке', async ({
  page,
  context,
}) => {
  await page.goto('./')
  await page.locator('main .book-choice button').first().click()
  await button(page, 'Начать правило').click()
  for (let n = 0; n < 8; n++) await page.keyboard.press('ArrowRight')
  const other = await context.newPage()
  await other.goto('./')
  await page.locator('.place').click()
  await button(page, 'Сменить порядок').click()
  await selected(page).click()
  await other.getByRole('button', { name: 'Меню', exact: true }).click()
  await button(other, /^Пяточисленные молитвы/).click()
  await other.keyboard.press('ArrowRight')
  await expect(page.locator('main.five h1')).toHaveText('Сподоби, Господи')
  await button(page, 'Продолжить').click()
  await expect(page.locator('.counter')).toHaveText('Молитва 7 из 10')
  await page.reload()
  await expect(page.locator('.counter')).toHaveText('Молитва 7 из 10')
  await page.getByRole('button', { name: 'Меню', exact: true }).click()
  await button(page, /^Пяточисленные молитвы/).click()
  await expect(page.locator('main.five h1')).toHaveText('Сподоби, Господи')
})

test('На узком экране с увеличенным текстом при переходе назад заголовок не прячет фокус', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await page.addStyleTag({ content: ':root {font-size:34px!important}' })
  await page.locator('main .book-choice button').first().click()
  await button(page, 'Создать свою копию').click()
  await button(page, 'Сохранить последование').focus()
  for (let n = 0; n < 18; n++) {
    await page.keyboard.press('Shift+Tab')
    const hidden = await dialog(page).evaluate((el) => {
      const target = document.activeElement
      const head = el.querySelector('.sheethead')
      if (!head || !target || head.contains(target) || !el.contains(target)) return null
      const r = target.getBoundingClientRect()
      return r.bottom <= head.getBoundingClientRect().bottom ||
        r.top >= el.getBoundingClientRect().bottom
        ? target.getAttribute('aria-label') || target.tagName
        : null
    })
    expect(hidden).toBeNull()
  }
})
