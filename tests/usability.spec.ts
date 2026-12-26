import { expect, type Page, test } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const iconLabel = 'Молиться перед увеличенной иконой'
const prayer = 'Богородице Дево'
async function start(page: Page) {
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Начать правило').click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.counter')).toHaveText('Молитва 1 из 10')
}

test('Видны четыре флажка, режим иконы сохраняется и не сбрасывает чётки', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('./')
  await button(page, 'Настройки чтения').click()
  await button(page, 'Хвойное').click()
  await button(page, 'Справа').click()
  const check = page.getByRole('checkbox', { name: iconLabel })
  const checks = page.getByRole('checkbox')
  await expect(checks).toHaveCount(4)
  const boxes = await checks.evaluateAll((inputs) =>
    inputs.map((input) => {
      const rect = input.getBoundingClientRect()
      return {
        right: rect.right,
        width: rect.width,
        height: rect.height,
        row: input.closest('label')?.getBoundingClientRect().height ?? 0,
      }
    }),
  )
  for (const box of boxes) {
    expect(box.right).toBeCloseTo(boxes[0].right)
    expect(box.width).toBeGreaterThanOrEqual(22)
    expect(box.width).toBe(box.height)
    expect(box.row).toBeGreaterThanOrEqual(44)
  }
  await expect(check).not.toBeChecked()
  await page.getByText(iconLabel, { exact: true }).click()
  await expect(check).toBeChecked()
  await page.getByRole('checkbox', { name: prayer }).check()
  await button(page, 'Закрыть').click()
  await start(page)
  await page.keyboard.press('ArrowRight')
  await page.reload()
  const strand = page.locator('.strand')
  await expect(page.locator('main.large .strand')).toBeVisible()
  await expect(strand).not.toHaveClass(/vertical/)
  await expect(strand).toHaveAccessibleDescription(/слева — назад, справа — далее/)
  await expect(page.locator('.controls button')).toHaveCount(3)
  // The cord itself is the only control above the two arrows. No extra visible labels.
  await expect(page.locator('.controls :not(.speech)').getByText(/^(Назад|Далее)$/)).toHaveCount(0)
  await button(page, 'Меню').click()
  await button(page, 'Настройки чтения').click()
  await expect(check).toBeChecked()
  await check.click()
  await expect(check).not.toBeChecked()
  await button(page, 'Закрыть').click()
  await expect(strand).toHaveClass(/vertical/)
  await expect(button(page, prayer)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.counter')).toHaveText('Молитва 2 из 10')
})

test('Наизусть — виден сам образ, обе стрелки внизу даже после поворота', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Настройки чтения').click()
  await page.getByRole('checkbox', { name: prayer }).check()
  await button(page, 'Закрыть').click()
  await start(page)
  await page.locator('.icon img').evaluate(async (img) => {
    await (img as HTMLImageElement).decode()
    await document.fonts.ready
  })
  for (const vertical of [false, true]) {
    if (vertical) {
      await button(page, 'Настройки чтения').click()
      await button(page, 'Справа').click()
      await button(page, 'Закрыть').click()
    }
    for (const [width, height, minImage] of [
      [428, 770, 260],
      [390, 664, 215],
      [320, 568, 145],
      [568, 320, 78],
      [844, 390, 140],
      [768, 1024, 485],
      [1024, 1366, 680],
      [1024, 768, 350],
      [1440, 900, 390],
    ]) {
      await page.setViewportSize({ width, height })
      const box = await page.evaluate(async () => {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const rect = (q: string) => {
          const element = document.querySelector(q)
          if (!element) throw Error(`Missing ${q}`)
          return element.getBoundingClientRect()
        }
        const image = rect('.icon img'),
          strand = rect('.strand')
        const arrows = Array.from(document.querySelectorAll('.arrow'), (a) => a.getBoundingClientRect())
        return {
          image: image.height,
          top: image.top,
          imageWidth: image.width,
          clear: image.right <= strand.left || image.bottom <= strand.top,
          bottom: arrows.map((a) => innerHeight - a.bottom),
          overflow: document.documentElement.scrollWidth - innerWidth,
          clipped: Array.from(document.querySelectorAll('.bead,.boundary'), (b) =>
            b.getBoundingClientRect(),
          ).some((r) => r.bottom > innerHeight || r.top < 0 || r.left < 0 || r.right > innerWidth),
        }
      })
      const label = JSON.stringify({ width, height, vertical, ...box })
      expect(box.image, label).toBeGreaterThanOrEqual(minImage)
      expect(box.imageWidth / box.image, label).toBeCloseTo(806 / 1020, 2)
      expect(box.top, label).toBeGreaterThanOrEqual(0)
      expect(box.clear, label).toBe(true)
      expect(box.clipped, label).toBe(false)
      expect(box.overflow, label).toBe(0)
      expect(box.bottom, label).toHaveLength(2)
      for (const gap of box.bottom) {
        expect(gap, label).toBeGreaterThanOrEqual(0)
        expect(gap, label).toBeLessThanOrEqual(width >= 740 && height >= 560 ? 72 : 40)
      }
    }
  }
})

test.describe('Задержка первого JPEG', () => {
  // Route the image request directly for this network fault only.
  test.use({ serviceWorkers: 'block' })
  test('Загрузка иконы не сдвигает кнопку, после десятой молитвы сразу видно управление', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 428, height: 770 })
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/icons/01.jpg', async (route) => {
      await gate
      await route.continue()
    })
    await page.goto('./')
    await button(page, 'Другие порядки чтения').click()
    await button(page, /^С краткими прошениями/).click()
    await button(page, 'Начать правило').click()
    const bottom = () =>
      page.locator('footer .primary').evaluate((el) => el.getBoundingClientRect().bottom)
    await page.evaluate(() => document.fonts.ready)
    const before = await bottom()
    const height = await page.locator('.icon').evaluate((el) => el.getBoundingClientRect().height)
    release()
    await page.locator('.icon img').evaluate((img) => (img as HTMLImageElement).decode())
    expect(height).toBeGreaterThanOrEqual(44)
    expect(Math.abs((await bottom()) - before)).toBeLessThanOrEqual(1)
    const textEnd = await page.locator('.written').evaluate((el) => el.getBoundingClientRect().bottom)
    const controlsTop = await page.locator('.controls').evaluate((el) => el.getBoundingClientRect().top)
    expect(textEnd).toBeLessThanOrEqual(controlsTop)
    await button(page, 'Перед иконой').click()
    for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowRight')
    await expect(page.locator('.counter')).toHaveText('Молитва 10 из 10')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.rubric')).toHaveText('Прошение')
    expect(await bottom()).toBeLessThanOrEqual(770)
  })
})

test('Две копии и возврат из Пяточисленных молитв различимы в меню', async ({ page }) => {
  await page.goto('./')
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Создать свою копию').click()
  const name = page.getByLabel('Название последования')
  await expect(name).toHaveValue('Моё последование')
  await button(page, 'Сохранить последование').click()
  await button(page, 'Начать правило').click()
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
  await button(page, 'Меню').click()
  await button(page, /^Пяточисленные молитвы/).click()
  await button(page, 'Меню').click()
  const resume = button(page, /^Богородичное правило/)
  await expect(resume).toContainText('Десяток 1 из 15 · Молитва 7 из 10')
  await resume.click()
  await expect(page.locator('.counter')).toHaveText('Молитва 7 из 10')
  await button(page, 'Меню').click()
  await button(page, /^Сменить порядок/).click()
  await button(page, 'Создать на основе текущего').click()
  await expect(name).toHaveValue('Моё последование 2')
  await name.fill('Моё последование')
  await expect(page.locator('dialog [role=status]')).toContainText('с таким названием')
})

test('Пяточисленные молитвы при 180% — листание не пропускает строки за кнопками', async ({ page }) => {
  await page.setViewportSize({ width: 851, height: 393 })
  await page.goto('./')
  await button(page, 'Настройки чтения').click()
  for (let i = 0; i < 8; i++) await button(page, 'Увеличить шрифт').click()
  await button(page, 'Закрыть').click()
  await button(page, 'Пяточисленные молитвы').click()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [851, 393],
    [1180, 820],
    [390, 664],
  ]) {
    await page.setViewportSize({ width, height })
    const { edge, line, covered } = await page.evaluate(() => {
      window.scrollTo(0, 0)
      const rect = document.querySelector('.controls')?.getBoundingClientRect()
      const verse = document.querySelector('.verse')
      if (!rect || !verse) throw Error('Missing controls or prayer')
      const text = verse.getBoundingClientRect()
      return {
        edge: rect.top,
        line: parseFloat(getComputedStyle(verse).lineHeight),
        covered: rect.left <= text.left && rect.right >= text.right,
      }
    })
    expect(covered).toBe(true)
    await page.keyboard.press('PageDown')
    const offset = await page.evaluate(() => window.scrollY)
    expect(offset).toBeGreaterThan(0)
    expect(offset).toBeLessThanOrEqual(edge - line + 1)
    await page.keyboard.press('PageUp')
    expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1)
    expect(
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const panel = document.querySelector('.controls')?.getBoundingClientRect()
        const text = document.querySelector('.verse')?.getBoundingClientRect()
        return panel && text && text.bottom <= panel.top && panel.bottom <= innerHeight + 1
      }),
    ).toBe(true)
  }
})
