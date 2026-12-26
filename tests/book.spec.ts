import { createHash } from 'node:crypto'
import { expect, type Page, test } from '@playwright/test'
import reference from '../src/book.sha256.json' with { type: 'json' }

function digest(...fields: string[]) {
  return createHash('sha256').update(fields.join('\u001f')).digest('hex')
}
const btn = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
async function introduction(page: Page, heading: string, expected: string) {
  await btn(page, heading).click()
  const article = page.locator('dialog .preface')
  const texts = await article.locator('.written').allTextContents()
  expect(digest(...texts)).toBe(expected)
  expect(await article.locator('.speech').allTextContents()).toEqual(texts)
  await btn(page, 'Закрыть').click()
}

// Use a fixed, independently collated fingerprint of the original pages, never
// the reader's content, sequence builder or current output as an expectation.
for (const hymnFirst of [true, false]) {
  test(`По книге · 228 шагов · ${hymnFirst ? 'песнопение' : 'три молитвы'} сначала`, async ({
    page,
  }) => {
    test.setTimeout(150000)
    await page.goto('./')
    await introduction(page, 'О Богородичном правиле', reference.introduction)
    await btn(page, hymnFirst ? /^Сначала песнопение/ : /^Сначала «Отче наш»/).click()
    await page.getByText('Все тексты молитв', { exact: true }).click()
    const notice = await page.locator('.order .opening-notice').innerText()
    await btn(page, 'Начать правило').click()
    const next = () => page.keyboard.press('ArrowRight')
    const capture = async () =>
      page.evaluate(() => {
        const text = (q: string) => document.querySelector(q)?.textContent ?? ''
        const visible = document.querySelector<HTMLElement>('main .written')
        if (!visible?.offsetHeight || visible.textContent !== text('main .verse .speech'))
          throw Error('Missing or divergent reading')
        return {
          text: visible.textContent,
          place: text('.place'),
          title: text('h1'),
          name: text('.rubric'),
          source: text('.words .note'),
          counter: text('.counter'),
          image: document.querySelector('main img')?.getAttribute('src'),
        }
      })
    const father = await capture()
    await next()
    const doors = await capture()
    expect([father.name, doors.name]).toEqual(['Отче наш', 'Милосердия двери'])
    expect([father.place, doors.place]).toEqual(['Начало правила', 'Начало правила'])
    await next()
    let hail = '',
      priest = ''
    for (let i = 1; i <= 15; i++) {
      const icon = String(i).padStart(2, '0')
      const src = `/theotokos/icons/${icon}.jpg`
      const img = page.locator('.icon img')
      await expect(img).toHaveAttribute('src', src)
      await expect
        .poll(() =>
          img.evaluate(
            (i: HTMLImageElement) => i.complete && i.currentSrc === i.src && i.naturalWidth > 0,
          ),
        )
        .toBe(true)
      const actual = await img.evaluate(async (pic: HTMLImageElement) => {
        await pic.decode()
        if (!pic.naturalWidth || !pic.offsetHeight) throw Error('Missing icon')
        const response = await fetch(pic.currentSrc)
        if (!response.ok || !response.headers.get('content-type')?.startsWith('image/jpeg'))
          throw Error(`Invalid image ${pic.currentSrc} (${response.status})`)
        const data = await response.arrayBuffer()
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join('')
      })
      expect(actual).toBe(reference.icons[icon as keyof typeof reference.icons])
      const check = async () => {
        const step = await capture()
        expect(step.place).toBe(`Десяток ${i} из 15`)
        expect(step.image).toBe(src)
        return step
      }
      await page.locator('.memory').click()
      const intention = await page.locator('.intention').textContent()
      const story = await page
        .locator('dialog')
        .evaluate((n) => n.querySelector('.story')?.textContent ?? '')
      await btn(page, 'Закрыть').click()
      for (let n = 1; n <= 10; n++) {
        const repeat = await check()
        if (!hail) hail = repeat.text
        expect(repeat.text).toBe(hail)
        expect(repeat.counter).toBe(`Молитва ${n} из 10`)
        await next()
      }
      const group = []
      for (let k = 0; k < 5; k++) {
        group.push(await check())
        await next()
      }
      const [a, b, c, hymn, petition] = hymnFirst ? [...group.slice(2), ...group.slice(0, 2)] : group
      if (!priest) priest = c.text
      expect([a.text, b.text, c.text]).toEqual([father.text, doors.text, priest])
      expect([a.name, b.name, c.name, petition.name]).toEqual([
        'Отче наш',
        'Милосердия двери',
        'За духовного отца',
        'Прошение',
      ])
      expect(
        digest(hymn.title, intention ?? '', hymn.name, hymn.source, hymn.text, petition.text, story),
      ).toBe(reference.decades[i - 1])
    }
    const closing = await capture()
    expect(closing.place).toBe('Завершение')
    expect(digest(notice, father.text, doors.text, hail, priest, closing.text)).toBe(reference.common)
    await next()
    await expect(page.locator('h1')).toHaveText('Правило завершено')
    await page.reload()
    await expect(page.locator('h1')).toHaveText('Правило завершено')
    await btn(page, 'Меню').click()
    await btn(page, /^Пяточисленные молитвы/).click()
    await btn(page, 'Меню').click()
    await expect(btn(page, /^(Сменить порядок|Выбрать порядок чтения)/)).toHaveCount(0)
    await introduction(page, 'О Пяточисленных молитвах', reference.fiveIntroduction)
  })
}

test('Икона с первого шага, границы нити, нажатия над стрелками, двойное касание и возврат', async ({
  page,
  isMobile,
  context,
}) => {
  await page.goto('./')
  await btn(page, 'Меню').click()
  await expect(page.locator('.status')).toHaveText('Готово к чтению без сети', { timeout: 30000 })
  await btn(page, 'Закрыть').click()
  await btn(page, /^Сначала песнопение/).click()
  await btn(page, 'Начать правило').click()
  await page.locator('.icon').click()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('main.large .rubric')).toHaveText('Отче наш')
  await btn(page, /^Далее/).click()
  await expect(page.locator('main.large .rubric')).toHaveText('Милосердия двери')
  await btn(page, /^Далее/).click()
  const count = async (n: number) => expect(page.locator('.counter')).toHaveText(`Молитва ${n} из 10`)
  async function hit(right: boolean, twice = false) {
    const strand = await page.locator('.strand').boundingBox()
    const arrow = await btn(page, right ? 'Далее' : 'Назад').boundingBox()
    if (!strand || !arrow) throw Error('Missing controls')
    const x = arrow.x + arrow.width / 2
    const y = strand.y + strand.height / 2
    expect(x).toBeGreaterThan(strand.x)
    expect(x).toBeLessThan(strand.x + strand.width)
    if (isMobile) {
      await page.touchscreen.tap(x, y)
      if (twice) await page.touchscreen.tap(x, y)
    } else if (twice) await page.mouse.dblclick(x, y)
    else await page.mouse.click(x, y)
  }
  await count(1)
  await hit(false)
  await expect(page.locator('.rubric')).toHaveText('Милосердия двери')
  await btn(page, /^Далее/).click()
  await hit(true, true)
  await count(2)
  await hit(false)
  await count(1)
  await hit(true)
  await count(2)
  await btn(page, 'Вернуться к обычному виду').click()
  await hit(false)
  await count(1)
  await hit(true)
  await count(2)
  await btn(page, 'Далее').click()
  await page.locator('.memory').click()
  await btn(page, 'Закрыть').click()
  await btn(page, 'Меню').click()
  await introduction(page, 'О Богородичном правиле', reference.introduction)
  await btn(page, 'Меню').click()
  await btn(page, /^(Сменить порядок|Выбрать порядок чтения)/).click()
  await btn(page, /^Сначала «Отче наш»/).click()
  await btn(page, 'Закрыть').click()
  await btn(page, /^Десятки и молитвы/).click()
  await btn(page, 'Заключительная молитва').click()
  await btn(page, 'Закрыть').click()
  await context.setOffline(true)
  await page.reload()
  await count(3)
  await btn(page, 'Меню').click()
  await btn(page, /^Пяточисленные молитвы/).click()
  await btn(page, 'Меню').click()
  await btn(page, /^Богородичное правило/).click()
  await count(3)
  await btn(page, 'Перед иконой').click()
  for (let k = 3; k < 10; k++) {
    await page.waitForTimeout(260)
    await btn(page, 'Далее').click()
  }
  await hit(true, true)
  await expect(page.locator('.rubric')).toHaveText('Тропарь, глас 4')
  await btn(page, 'Назад').click()
  await count(10)
  for (let k = 0; k < 6; k++) await btn(page, /^Далее/).click()
  await count(1)
  await expect(page.locator('.place')).toHaveText('Десяток 2 из 15')
})
