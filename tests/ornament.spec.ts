import { expect, type Page, test } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function checkAlignment(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  const cross = page.locator('.divider svg')
  if (width > height && height <= 365) return expect(cross).toBeHidden()
  await expect(cross).toBeVisible()
  const layout = await page.evaluate(() => {
    const element = (selector: string) => {
      const el = document.querySelector(selector)
      if (!el) throw Error(`Missing ${selector}`)
      return el
    }
    const rect = (selector: string) => element(selector).getBoundingClientRect()
    const words = rect('.words')
    const style = getComputedStyle(element('.words'))
    const left = words.left + parseFloat(style.paddingLeft)
    const right = words.right - parseFloat(style.paddingRight)
    const center = (left + right) / 2
    const divider = element('.divider')
    const line = (side: string) => {
      const css = getComputedStyle(divider, side)
      return css.display === 'none' || !parseFloat(css.height) ? 0 : parseFloat(css.width)
    }
    const items = ['.divider svg', '.divider', '.words .link']
    if (document.querySelector('.words .verse')) items.push('.words .verse')
    if (rect('.scene').right > words.left) items.push('.icon img', 'h1', '.memory')
    const boxes = items.map(rect)
    const rail = document.querySelector('.vertical')?.getBoundingClientRect()
    return {
      offsets: boxes.map((r) => Math.abs(r.x + r.width / 2 - center)),
      before: line('::before'),
      after: line('::after'),
      clear: !rail || Math.max(right, ...boxes.map((r) => r.right)) <= rail.left,
    }
  })
  expect(Math.max(...layout.offsets), `${width}×${height}`).toBeLessThanOrEqual(1)
  expect(layout.before).toBeGreaterThan(0)
  expect(layout.after).toBe(layout.before)
  expect(layout.clear).toBe(true)
}

test('Крест и обе черты по центру молитвы при смене положения чёток и размера текста', async ({
  page,
}) => {
  await page.goto('./')
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Начать правило').click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.counter')).toHaveText('Молитва 1 из 10')
  await button(page, 'Настройки чтения').click()
  await button(page, 'Хвойное').click()
  await button(page, 'Справа').click()
  await page.getByLabel('Богородице Дево', { exact: true }).check()
  await button(page, 'Закрыть').click()
  await expect(page.locator('.vertical')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await checkAlignment(page, 393, 720)
  await button(page, 'Богородице Дево').click()
  await expect(page.locator('.verse')).toBeVisible()
  for (const [width, height] of [
    [320, 568],
    [393, 720],
    [768, 1024],
    [1024, 1366],
    [1024, 768],
    [1440, 900],
    [670, 365],
    [670, 366],
  ]) {
    await checkAlignment(page, width, height)
  }
  await checkAlignment(page, 390, 844)
  await button(page, 'Перед иконой').click()
  await expect(page.locator('.words')).toHaveCount(0)
  await button(page, 'Вернуться к обычному виду').click()
  await button(page, 'Богородице Дево').click()
  await expect(page.locator('.verse')).toBeVisible()
  for (const [action, count] of [
    ['Уменьшить шрифт', 2],
    ['Увеличить шрифт', 10],
  ] as const) {
    await button(page, 'Настройки чтения').click()
    for (let i = 0; i < count; i++) await button(page, action).click()
    await button(page, 'Закрыть').click()
    await checkAlignment(page, 390, 844)
  }
  await button(page, 'Настройки чтения').click()
  await button(page, 'Под молитвой').click()
  await button(page, 'Закрыть').click()
  await checkAlignment(page, 390, 844)
})

// Read the actual browser composite, including the page gradient behind the engraving.
async function checkPrint(page: Page, selector: string, art: string) {
  const img = page.locator(`${selector} img`)
  await expect(img).toHaveAttribute('src', `/theotokos/icons/${art}.jpg`)
  await img.evaluate((el: HTMLImageElement) => el.decode())
  await img.scrollIntoViewIfNeeded()
  const png = await page.screenshot({ scale: 'css' })
  const print = await img.evaluate(async (el, data) => {
    const shot = new Image()
    shot.src = `data:image/png;base64,${data}`
    await shot.decode()
    const canvas = document.createElement('canvas')
    canvas.width = shot.width
    canvas.height = shot.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Missing canvas')
    ctx.drawImage(shot, 0, 0)
    const { left, top, width, height } = el.getBoundingClientRect()
    const accent = getComputedStyle(el).getPropertyValue('--accent').trim()
    const ink = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16))
    const distance = (a: ArrayLike<number>, b: ArrayLike<number>) =>
      Math.max(...ink.map((_, i) => Math.abs(a[i] - b[i])))
    const pixel = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data
    const corners = []
    for (const x of [left + 3, left + width - 4]) {
      for (const y of [top + 3, top + height - 4]) {
        corners.push(distance(pixel(x, y), pixel(x < left + width / 2 ? left - 3 : left + width + 3, y)))
      }
    }
    const center = ctx.getImageData(left + width / 3, top + height / 3, width / 3, height / 3).data
    const bg = pixel(left - 3, top + height / 2)
    const half = ink.map((value, i) => (value + bg[i]) / 2)
    let strokes = 0
    let shades = 0
    for (let i = 0; i < center.length; i += 4) {
      const color = center.subarray(i, i + 3)
      if (distance(color, ink) <= 24) strokes++
      if (distance(color, half) <= 16) shades++
    }
    return { corners, strokes, shades }
  }, png.toString('base64'))
  expect(Math.max(...print.corners), `${selector} · углы`).toBeLessThanOrEqual(5)
  expect(print.strokes, `${selector} · линии`).toBeGreaterThan(20)
  expect(print.shades, `${selector} · полутона`).toBeGreaterThan(20)
}

for (const theme of ['Хвойное', 'Светлое', 'Тёмное', 'Системное']) {
  test(`Заставки на фоне страницы в цвете темы · ${theme}`, async ({ page }) => {
    await page.setViewportSize(
      theme === 'Светлое' ? { width: 320, height: 568 } : { width: 393, height: 844 },
    )
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('./')
    await button(page, 'Настройки чтения').click()
    await button(page, theme).click()
    await button(page, 'Закрыть').click()
    await checkPrint(page, '.home', 'introduction')
    if (theme === 'Системное') {
      await page.emulateMedia({ colorScheme: 'dark' })
      await checkPrint(page, '.home', 'introduction')
    }
    await button(page, 'О Богородичном правиле').click()
    await checkPrint(page, '.preface', 'introduction')
    await button(page, 'Закрыть').click()
    await button(page, /^Пяточисленные молитвы/).click()
    await button(page, 'Меню').click()
    await button(page, 'О Пяточисленных молитвах').click()
    await checkPrint(page, '.preface', 'five')
    await button(page, 'Закрыть').click()
    for (let i = 1; i < 28; i++) await page.keyboard.press('ArrowRight')
    await expect(page.locator('h1')).toHaveText('Перед образом Богородицы')
    await checkPrint(page, '.five', 'five')
  })
}
