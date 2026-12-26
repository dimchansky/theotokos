import { createHash } from 'node:crypto'
import { expect, type Page, test } from '@playwright/test'
import reference from '../src/book.sha256.json' with { type: 'json' }

const five = [
  'Слава Тебе, Христу Богу моему',
  'Сподоби, Господи',
  'Боже, милостив буди мне',
  'Молитва ко Господу Иисусу Христу',
  'Царю Небесный',
  'Трисвятое',
  'Слава Отцу и Сыну и Святому Духу',
  ...[
    'Пророчество Симеона',
    'Поиски Отрока Иисуса в Иерусалиме',
    'Весть о взятии Христа под стражу',
    'Распятие Господа',
    'Положение во гроб',
  ].flatMap((t) => ['Отче наш', 'Богородице Дево, радуйся', t]),
  'О Премилостивая Дево',
  'Земные радости',
  'Небесные радости',
  'И мне, недостойному',
  'От скверных устен моих',
  'Перед образом Богородицы',
  'Достойно есть',
  'Благодарение',
]

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function menu(page: Page, option: RegExp) {
  await button(page, 'Меню').click()
  await page.getByRole('dialog').getByRole('button', { name: option }).click()
}

async function preview(page: Page, name: RegExp) {
  await menu(page, /^(Сменить порядок|Выбрать порядок чтения)/)
  await page.getByRole('dialog').getByRole('button', { name }).click()
}

async function section(page: Page, title: RegExp) {
  await button(page, /^(Десятки и молитвы|Молитвы) · /).click()
  const entry = page
    .getByRole('dialog')
    .locator('details')
    .filter({
      has: page.locator('summary').filter({ hasText: title }),
    })
  await expect(entry).toBeVisible()
  if ((await entry.getAttribute('open')) === null) await entry.locator('summary').click()
  return entry
}

test('Краткие прошения начинаются с двух молитв и сохраняют особый порядок 13-го десятка', async ({
  page,
}) => {
  await page.goto('./')
  await preview(page, /^С краткими прошениями/)
  await button(page, 'Начать правило').click()
  const title = page.getByRole('main').getByRole('heading', { level: 2 })
  await expect(title).toHaveText('Отче наш')
  await button(page, /^Далее/).click()
  await expect(title).toHaveText('Милосердия двери')
  await button(page, /^Далее/).click()
  await expect(button(page, /^Чётки\. Молитва 1 из 10/)).toBeVisible()

  const thirteenth = await section(page, /^13\. Сошествие/)
  await thirteenth.getByRole('button', { name: 'Сердце чисто' }).click()
  await button(page, 'Читать отсюда').click()
  await page.reload()
  await expect(button(page, 'Десятки и молитвы · Десяток 13 из 15')).toBeVisible()
  await expect(title).toHaveText('Сердце чисто')
  await button(page, /^Далее/).click()
  await expect(title).toHaveText('Прошение')
})

test('Сохранённая копия меняет только второй десяток и начинает действовать при выборе', async ({
  page,
}) => {
  await page.goto('./')
  await preview(page, /^С песнопениями/)
  await button(page, 'Начать правило').click()
  await preview(page, /^На Канавке/)
  await button(page, 'Создать свою копию').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Название последования').fill('Моё чтение')
  await dialog
    .getByLabel('Выбрать десяток')
    .selectOption({ label: '2. Введение во храм Пресвятой Богородицы' })
  await button(page, 'Изменить только этот десяток').click()
  // The final matching row belongs to the exception, below the common order.
  await button(page, 'Выше · Отче наш').last().click()
  await button(page, 'Сохранить последование').click()
  await expect(dialog.getByRole('heading', { name: 'Моё чтение' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Отче наш' })).toBeVisible()

  await preview(page, /^Моё чтение/)
  await button(page, 'Начать правило').click()
  await expect(button(page, /^Чётки\. Молитва 1 из 10/)).toBeVisible()
  const second = await section(page, /^2\. Введение/)
  await second.getByRole('button', { name: 'Отче наш' }).click()
  await button(page, 'Читать отсюда').click()
  await button(page, /^Далее/).click()
  await expect(button(page, 'Десятки и молитвы · Десяток 2 из 15')).toBeVisible()
  await expect(button(page, /^Чётки\. Молитва 1 из 10/)).toBeVisible()

  await preview(page, /^На Канавке/)
  await expect(dialog.getByRole('listitem')).toHaveText([
    'Богородице Дево × 10',
    'Отче наш',
    'Милосердия двери',
  ])
  await expect(dialog.getByText(/^Десяток 2 из 15/)).toHaveCount(0)
})

test('Оглавления ведут к отдельным молитвам, и у каждого правила своя закладка', async ({ page }) => {
  await page.goto('./')
  await preview(page, /^С песнопениями/)
  await button(page, 'Начать правило').click()
  const third = await section(page, /^3\. Благовещение/)
  await third.getByRole('button', { name: 'Тропарь, глас 4' }).click()
  await button(page, 'Читать отсюда').click()
  await menu(page, /^Пяточисленные молитвы/)
  const fourth = await section(page, /^Четвёртая молитва$/)
  await fourth.getByRole('button', { name: '19. Распятие Господа' }).click()
  await button(page, 'Читать отсюда').click()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Распятие Господа')
  await expect(button(page, 'Молитвы · Молитва 4 из 5')).toBeVisible()
  await menu(page, /^Богородичное правило/)
  await page.reload()
  await expect(button(page, 'Десятки и молитвы · Десяток 3 из 15')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Тропарь, глас 4')
  await menu(page, /^Пяточисленные молитвы/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Распятие Господа')
})

test('Все 30 шагов Пяточисленных молитв можно завершить, не потеряв место в десятке', async ({
  page,
}) => {
  await page.goto('./')
  await preview(page, /^С песнопениями/)
  await button(page, 'Начать правило').click()
  await button(page, /^Далее/).click()
  await button(page, 'Далее').click()
  const bead = button(page, /^Чётки\. Молитва 2 из 10/)
  await expect(bead).toBeVisible()
  await menu(page, /^Пяточисленные молитвы/)
  const heading = page.getByRole('heading', { level: 1 })
  const next = button(page, /^Далее/)
  expect(five).toHaveLength(30)
  for (const [index, prayer] of five.entries()) {
    await expect(heading).toHaveText(prayer)
    const parts = await page.locator('.words').evaluate((box) => {
      const text = (q: string) => box.querySelector(q)?.textContent ?? ''
      return [
        text('.note:has(+ .verse)'),
        text('.written'),
        text('.verse + .note'),
        text('.verse .speech'),
      ]
    })
    expect(parts[1]).toEqual(parts[3])
    expect(createHash('sha256').update(parts.slice(0, 3).join('\u001f')).digest('hex')).toBe(
      reference.five[index],
    )
    if (index === 27) await expect(page.locator('.words img')).toBeVisible()
    await expect(next).toContainText(index === 29 ? 'Завершить' : `Шаг ${index + 1} из 30`)
    await next.click()
  }
  await expect(heading).toHaveText('Молитвы прочитаны')
  await page.reload()
  await expect(heading).toHaveText('Молитвы прочитаны')
  await menu(page, /^Богородичное правило/)
  await expect(bead).toBeVisible()
  await menu(page, /^Пяточисленные молитвы/)
  await expect(heading).toHaveText('Молитвы прочитаны')
})
