import { expect, type Page, test } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('theotokos:reader:v1'))
test('Ошибка записи не закрывает редактор, повторное сохранение и перенос настроек', async ({
  page,
}) => {
  await page.goto('./')
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Начать правило').click()
  await button(page, /^Далее/).click()
  await button(page, 'Меню').click()
  await button(page, /^(Сменить порядок|Выбрать порядок чтения)/).click()
  await button(page, /^На Канавке/).click()
  await button(page, 'Создать свою копию').click()
  const field = page.getByLabel('Название последования')
  await field.fill('Моя копия')
  const previous = await stored(page)
  await page.evaluate(() => {
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      Storage.prototype.setItem = real
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await button(page, 'Сохранить последование').click()
  await expect(page.getByRole('alert')).toContainText('в редакторе')
  await expect(page.getByRole('alert')).toBeInViewport()
  await page.keyboard.press('Shift+Tab')
  const retry = button(page, 'Сохранить последование')
  await expect(retry).toBeFocused()
  await expect(retry).toBeInViewport()
  expect(
    await retry.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }),
  ).toBe(true)
  await expect(field).toHaveValue('Моя копия')
  expect(await stored(page)).toBe(previous)
  await button(page, 'Сохранить последование').click()
  await expect(page.locator('dialog h3').first()).toHaveText('Моя копия')
  await page.reload()
  await expect(page.locator('.rubric')).toHaveText('Милосердия двери')
  await button(page, 'Меню').click()
  await button(page, 'Перенос настроек').click()
  const saved = await stored(page)
  const input = page.locator('input[type=file]')
  await input.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(page.locator('dialog [role=status]')).toContainText('Данные не изменены')
  expect(await stored(page)).toBe(saved)
  const pending = page.waitForEvent('download')
  await button(page, 'Сохранить настройки и последования').click()
  const path = await (await pending).path()
  if (!path) throw Error('Missing backup')
  await page.evaluate(() => {
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      Storage.prototype.setItem = real
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  page.on('dialog', (d) => d.accept())
  await input.setInputFiles(path)
  await expect(page.locator('dialog [role=status]')).toContainText('Не удалось сохранить')
  expect(await stored(page)).toBe(saved)
  await input.setInputFiles(path)
  await expect(page.locator('dialog [role=status]')).toContainText('восстановлены')
  await button(page, 'Закрыть').click()
  await expect(page.locator('.rubric')).toHaveText('Милосердия двери')
})

test('Старая схема, личный текст и обе позиции переживают обновление', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => {
    const old = {
      id: 'mp',
      name: 'С песнопениями',
      before: [],
      each: ['father', 'hail', 'hymn', 'doors', 'petition'],
      after: [],
      exceptions: {},
    }
    localStorage.setItem(
      'theotokos:reader:v1',
      JSON.stringify({
        active: old,
        plans: [
          {
            ...old,
            id: '123-456',
            name: 'Личное',
            exceptions: { 1: [{ title: 'Проверка', text: 'Текст сохранён' }, 'hail'] },
          },
        ],
        index: 4,
        fiveIndex: 18,
        isFive: false,
        icon: true,
        vertical: true,
        hidden: ['doors'],
        size: 110,
        theme: 'pine',
      }),
    )
  })
  await page.reload()
  await expect(page.locator('.counter')).toHaveText('Молитва 4 из 10')
  await expect(page.locator('main.large')).toBeVisible()
  await button(page, 'Меню').click()
  await button(page, /^Пяточисленные молитвы/).click()
  await expect(page.locator('h1')).toHaveText('Распятие Господа')
  await button(page, 'Меню').click()
  await button(page, /^Богородичное правило/).click()
  await button(page, 'Меню').click()
  await button(page, 'Начать заново').click()
  await expect(page.locator('.order')).toContainText('Достойно есть')
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Начать правило').click()
  await button(page, 'Закрыть').click()
  await expect(page.locator('.counter')).toHaveText('Молитва 4 из 10')
  await button(page, 'Меню').click()
  await button(page, 'Начать заново').click()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Начать правило').click()
  await page.reload()
  const data = JSON.parse((await stored(page)) ?? '{}')
  expect(data.index).toBe(0)
  expect(data.active.exceptions[3]).toContain('worthy')
  expect(data.plans[0].exceptions[1][0].text).toBe('Текст сохранён')
  expect(data.fiveIndex).toBe(18)
  expect(data.size).toBe(110)
  expect(data.theme).toBe('pine')
})

test('Устаревший просмотр из другой вкладки не меняет чужую закладку', async ({ page, context }) => {
  await page.goto('./')
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Начать правило').click()
  const other = await context.newPage()
  await other.goto('./')
  await button(page, /^Десятки и молитвы/).click()
  await button(page, 'Заключительная молитва').click()
  await expect(button(page, 'Читать отсюда')).toBeVisible()
  await button(other, 'Меню').click()
  await button(other, /^Пяточисленные молитвы/).click()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('h1')).toHaveText('Слава Тебе, Христу Богу моему')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Слава Тебе, Христу Богу моему')
})
test('Отмена создания копии возвращает к исходному порядку', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Другие порядки чтения').click()
  await button(page, /^На Канавке/).click()
  await button(page, 'Создать свою копию').click()
  await page.getByLabel('Название последования').fill('Отменено')
  await button(page, 'Назад').click()
  await expect(page.locator('.order h3').first()).toHaveText('На Канавке')
  await button(page, 'Начать правило').click()
  const state = JSON.parse((await stored(page)) ?? '{}')
  expect(state.active.id).toBe('kanavka')
  expect(state.plans).toHaveLength(0)
})
test('Двойное нажатие на кнопки счёта меняет позицию только один раз', async ({ page }) => {
  await page.goto('./')
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Начать правило').click()
  await button(page, /^Далее/).click()
  await button(page, /^Далее/).click()
  await button(page, 'Далее').dblclick()
  await expect(page.locator('.counter')).toHaveText('Молитва 2 из 10')
  await button(page, 'Назад').dblclick()
  await expect(page.locator('.counter')).toHaveText('Молитва 1 из 10')
})

test('Пяточисленные молитвы сохраняют закладку при отмене нового начала после перехода к концу', async ({
  page,
}) => {
  await page.goto('./')
  await button(page, 'Пяточисленные молитвы').click()
  for (let n = 0; n < 5; n++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('h1')).toHaveText('Трисвятое')
  await button(page, /^Молитвы · /).click()
  await page.locator('dialog summary').last().click()
  await button(page, '30. Благодарение').click()
  await button(page, 'Читать отсюда').click()
  await button(page, /^Далее/).click()
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Начать заново').click()
  await page.reload()
  await button(page, 'Вернуться к закладке').click()
  await expect(page.locator('h1')).toHaveText('Трисвятое')
})
test('Если запись недоступна, можно молиться и переключать правила в этом окне', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await page.goto('./')
  await button(page, /^Сначала «Отче наш»/).click()
  await button(page, 'Начать правило').click()
  await button(page, /^Далее/).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await button(page, 'Меню').click()
  await button(page, /^Пяточисленные молитвы/).click()
  await expect(page.locator('h1')).toHaveText('Слава Тебе, Христу Богу моему')
  await button(page, 'Меню').click()
  await button(page, /^Богородичное правило/).click()
  await expect(page.locator('.rubric')).toHaveText('Милосердия двери')
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await stored(page)).toBeNull()
})
