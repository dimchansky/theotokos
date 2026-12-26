import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
async function counter(page: Page, n: number) {
  await expect(page.locator('.counter')).toHaveText(`Молитва ${n} из 10`)
}
async function begin(page: Page) {
  await button(page, /^Сначала песнопение и прошение/).click()
  await button(page, 'Начать правило').click()
  await button(page, /^Далее/).click()
}
async function ready(page: Page) {
  await page.goto('./')
  await button(page, 'Меню').click()
  await expect(page.getByText('Готово к чтению без сети')).toBeVisible({ timeout: 30000 })
  await button(page, 'Закрыть').click()
}
async function checkImage(page: Page) {
  await expect
    .poll(() => page.locator('.icon img').evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
}

test('Перезапуск без сети на тропаре и доступ ко всем 15 иконам', async ({ page, context, baseURL }) => {
  await ready(page)
  await begin(page)
  await button(page, /^Далее/).click()
  for (let n = 1; n < 4; n++) await page.locator('.strand').press('Enter')
  await counter(page, 4)
  await page.locator('.place').click()
  await page.locator('dialog [aria-current=step]').click()
  await counter(page, 4)
  await button(page, 'Перед иконой').click()
  await page.locator('.strand').click()
  await counter(page, 5)
  await button(page, 'Вернуться к обычному виду').click()
  await counter(page, 5)
  await button(page, 'Перед иконой').click()
  for (let n = 5; n <= 10; n++) {
    // Separate deliberate clicks from an accidental second tap in the same place.
    await page.waitForTimeout(260)
    await button(page, 'Далее').click()
  }
  await expect(page.locator('.rubric')).toHaveText('Тропарь, глас 4')
  await page.close()
  await context.setOffline(true)
  const tab = await context.newPage()
  await tab.goto(baseURL as string)
  await expect(tab.locator('.rubric')).toHaveText('Тропарь, глас 4')
  await button(tab, 'Назад').click()
  await counter(tab, 10)
  await expect(tab.locator('main.large')).toBeVisible()
  await expect(tab.locator('.verse')).toHaveCount(0)
  await button(tab, /^Десятки и молитвы/).click()
  await expect(tab.locator('summary img')).toHaveCount(15)
  await expect
    .poll(() =>
      tab
        .locator('summary img')
        .evaluateAll((imgs) => imgs.filter((img) => (img as HTMLImageElement).naturalWidth > 0).length),
    )
    .toBe(15)
  await tab.locator('summary').last().click()
  await tab.locator('details').last().getByRole('button', { name: 'Прошение' }).click()
  await expect(tab.locator('dialog .inspect')).toBeVisible()
  await button(tab, 'Закрыть').click()
  await counter(tab, 10)
  await button(tab, /^Десятки и молитвы/).click()
  await button(tab, 'Заключительная молитва').click()
  await button(tab, 'Читать отсюда').click()
  await checkImage(tab)
  await tab.keyboard.press('ArrowRight')
  await expect(tab.locator('h1')).toHaveText('Конец последования')
  await tab.reload()
  await expect(tab.locator('h1')).toHaveText('Конец последования')
  await button(tab, 'Вернуться к закладке').click()
  await counter(tab, 10)
})
test('Жест, отмена, поворот, вертикальные чётки и настройки', async ({ page, isMobile }) => {
  await page.goto('./')
  await begin(page)
  await button(page, /^Далее/).click()
  const strand = page.locator('.strand')
  if (isMobile) await strand.tap()
  else await strand.press('Enter')
  await counter(page, 2)
  const drag = async (dx: number, dy: number, cancel = false) => {
    const box = await strand.boundingBox()
    if (!box) throw Error('Missing strand')
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + dy, { steps: 5 })
    if (cancel) await strand.dispatchEvent('pointercancel')
    await page.mouse.up()
  }
  await drag(-130, 0)
  await counter(page, 3)
  await drag(90, 0, true)
  await counter(page, 3)
  await drag(90, 0)
  await counter(page, 2)
  await page.locator('.memory').click()
  await expect(page.locator('.story')).not.toBeEmpty()
  await button(page, 'Закрыть').click()
  await button(page, 'Настройки чтения').click()
  await button(page, 'Справа').click()
  await button(page, 'Хвойное').click()
  await button(page, 'Увеличить шрифт').click()
  await page.getByLabel('Богородице Дево', { exact: true }).check()
  await button(page, 'Закрыть').click()
  await page.reload()
  await expect(page.locator('.verse')).toHaveCount(0)
  await button(page, 'Богородице Дево').click()
  await expect(page.locator('.verse')).toBeVisible()
  await expect(strand).toHaveClass(/vertical/)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'pine')
  await drag(0, 95)
  await counter(page, 3)
  await drag(0, -95)
  await counter(page, 2)
  await page.setViewportSize({ width: 1024, height: 768 })
  await counter(page, 2)
})
test('Ширина, ударения и десять бусин на телефонах, планшетах и компьютерах', async ({ page }, info) => {
  await page.goto('./')
  await begin(page)
  await checkImage(page)
  await page.evaluate(() => document.fonts.ready)
  const snap = async (name: string) => {
    if (process.env.SCREENSHOTS)
      await page.screenshot({
        path: `/tmp/theotokos-${info.project.name}-${name}.png`,
        scale: 'css',
        fullPage: true,
      })
  }
  await snap('start')
  await button(page, /^Далее/).click()
  await snap('prayer')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.bead')).toHaveCount(10)
    await expect(page.locator('.boundary')).toHaveCount(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const valid = await page.locator('.written .stress').evaluateAll(
      (nodes) =>
        nodes.length > 5 &&
        nodes.every((n) => {
          const glyph = n.getBoundingClientRect()
          const raw = n.querySelector('.mark')?.getBoundingClientRect()
          const mark = getComputedStyle(n, '::after')
          return (
            raw?.width === 0 &&
            glyph.width > 0 &&
            parseFloat(mark.left) < glyph.width &&
            parseFloat(mark.left) > 0
          )
        }),
    )
    expect(valid, `stress ${width}`).toBe(true)
    if (width === 1280 || width === 320 || width === 768) await snap(`size${width}`)
    await button(page, 'Перед иконой').click()
    await expect(page.locator('main.large .strand')).toBeVisible()
    const fit = await page.evaluate(() => {
      const icon = document.querySelector('.icon')?.getBoundingClientRect()
      const strand = document.querySelector('.strand')?.getBoundingClientRect()
      const picture = document.querySelector('.icon img')?.getBoundingClientRect()
      return (
        !!picture &&
        picture.height > 75 &&
        !!icon &&
        !!strand &&
        icon.bottom <= strand.top &&
        strand.bottom <= window.innerHeight + 2
      )
    })
    expect(fit, `icon and beads ${width}`).toBe(true)
    if (width === 390) await snap('large')
    await button(page, 'Вернуться к обычному виду').click()
  }
})
test('На основном экране нет серьёзных нарушений доступности', async ({ page }) => {
  await page.goto('./')
  await begin(page)
  await button(page, /^Далее/).click()
  const report = await new AxeBuilder({ page }).analyze()
  expect(
    report.violations
      .filter((v) => v.impact === 'critical' || v.impact === 'serious')
      .map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([])
})
test('Смена вкладки сохраняет место и настройки', async ({ page, context }) => {
  await page.goto('./')
  await begin(page)
  const other = await context.newPage()
  await other.goto('./')
  await button(page, /^Далее/).click()
  await button(page, 'Далее').click()
  await counter(other, 2)
  await button(other, 'Настройки чтения').click()
  await button(other, 'Тёмное').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await counter(page, 2)
})
test('Оформление системы и чтение в браузере без новых методов JS', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(Array.prototype, 'at')
    Reflect.deleteProperty(Object, 'hasOwn')
    Reflect.deleteProperty(Crypto.prototype, 'randomUUID')
  })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  const status = page.locator('meta[name=theme-color]')
  await expect(status).toHaveAttribute('content', '#fcf8ef')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(status).toHaveAttribute('content', '#24201c')
  await begin(page)
  await page.reload()
  await expect(page.locator('.rubric')).toHaveText('Милосердия двери')
  await button(page, 'Меню').click()
  await button(page, /^(Сменить порядок|Выбрать порядок чтения)/).click()
  await button(page, 'Создать на основе текущего').click()
  await expect(page.getByLabel('Название последования')).toBeVisible()
})
