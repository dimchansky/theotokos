import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'

// Serve the production build on its own origin. Give each release distinct
// entry URLs and make the real worker fetch the largest icon again.
async function editions(changeLazyImport = false) {
  const files = new Set(readdirSync('dist', { recursive: true, encoding: 'utf8' }))
  const lazy = [...files].find((file) => file.startsWith('assets/import-wrapper-'))
  if (!lazy) throw Error('Missing dynamic import')
  const mime: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.webmanifest': 'application/manifest+json',
  }
  const state = { edition: 1, interrupt: false, interruptions: 0, offline: false, fault: '' }
  const integrity = (text: string) => `sha256-${createHash('sha256').update(text).digest('base64')}`
  const html = readFileSync('dist/index.html', 'utf8')
  const scripts = [...files]
    .filter((file) => file.startsWith('assets/') && file.endsWith('.js'))
    .map((file) => readFileSync(join('dist', file), 'utf8'))
  const server = createServer((req, res) => {
    // A worker's network stack may bypass the page's offline emulation.
    if (state.offline) return res.destroy()
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const tag = state.edition === 1 ? '' : `v${state.edition}-`
    const path = url.pathname.replace(/^\/theotokos\//, '') || 'index.html'
    const name = path
      .replace(`assets/index-${tag}`, 'assets/index-')
      .replace(`assets/import-wrapper-${tag}`, 'assets/import-wrapper-')
    const entries = (text: string) => text.replaceAll('assets/index-', `assets/index-${tag}`)
    const editionHtml = entries(html).replace('<html ', `<html data-edition="${state.edition}" `)
    const script = (text: string) =>
      changeLazyImport ? text.replaceAll('import-wrapper-', `import-wrapper-${tag}`) : text
    if (!files.has(name) || !mime[extname(name)]) return res.writeHead(404).end()
    const data = readFileSync(join('dist', name))
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', mime[extname(name)])
    if (name === 'index.html') {
      if (state.fault === 'stale') {
        state.interruptions++
        return res.end(html)
      }
      return res.end(editionHtml)
    }
    if (extname(name) === '.js') {
      // Simulate changing a chunk that the old page hasn't imported yet.
      if (state.fault === 'short' && name.startsWith('assets/index-')) {
        state.interruptions++
        return res.end(data.subarray(0, 262144))
      }
      const source = script(data.toString())
      if (name !== 'sw.js') return res.end(source)
      let release = entries(source)
        .replace(integrity(html), integrity(editionHtml))
        .replace(/"revision":"(?=[^"]+","url":"(?:index\.html|icons\/12\.jpg)")/g, `"revision":"${tag}`)
      if (changeLazyImport) {
        for (const original of scripts)
          release = release.replace(integrity(original), integrity(script(original)))
      }
      return res.end(release)
    }
    if (name === 'icons/12.jpg' && state.interrupt) {
      state.interruptions++
      res.setHeader('Content-Length', data.length)
      res.write(data.subarray(0, 262144), () => res.destroy())
      return
    }
    res.end(data)
  })
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready))
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('Missing local server')
  return {
    state,
    lazy,
    url: `http://127.0.0.1:${address.port}/theotokos/`,
    close: () => server.close(),
  }
}

async function worker(page: Page) {
  return page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration()
    return [r?.active?.state, r?.installing?.state, r?.waiting?.state]
  })
}

async function allIcons(page: Page) {
  return page.evaluate(async () => {
    const names = ['five', 'introduction']
    for (let n = 1; n <= 15; n++) names.push(String(n).padStart(2, '0'))
    for (const name of names) {
      const icon = new Image()
      icon.src = `icons/${name}.jpg`
      await icon.decode()
    }
  })
}

test.skip(!!process.env.CHECK_URL, 'Проверяет локальную сборку')
const button = (p: Page, name: string | RegExp) => p.getByRole('button', { name })

for (const fault of ['stale', 'short']) {
  test(`Ответ 200 с ошибкой (${fault}) не заменяет рабочую версию и допускает повтор`, async ({
    page,
    context,
  }) => {
    const { url, state, close } = await editions()
    try {
      await page.goto(url)
      await button(page, 'Меню').click()
      const status = page.locator('dialog p.status')
      await expect(status).toHaveText('Готово к чтению без сети', { timeout: 30000 })
      const original = await page.waitForFunction(() => navigator.serviceWorker.controller)
      state.edition = 2
      state.fault = fault
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      await expect.poll(() => state.interruptions, { timeout: 15000 }).toBeGreaterThan(0)
      await expect
        .poll(() => worker(page), { timeout: 15000 })
        .toEqual(['activated', undefined, undefined])
      expect(await page.evaluate((old) => navigator.serviceWorker.controller === old, original)).toBe(
        true,
      )
      state.offline = true
      await context.setOffline(true)
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-edition', '1')
      await button(page, 'Меню').click()
      await expect(status).toHaveText('Готово к чтению без сети')
      state.fault = ''
      state.offline = false
      await context.setOffline(false)
      await page.evaluate(() => window.dispatchEvent(new Event('online')))
      await expect(button(page, 'Обновить страницу')).toBeVisible({ timeout: 20000 })
      state.offline = true
      await context.setOffline(true)
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-edition', '2')
      await expect(button(page, 'Меню')).toBeVisible()
    } finally {
      close()
    }
  })
}

test('При ошибке сохранения места не предлагается прерывать чтение', async ({ page }) => {
  const { url, state, close } = await editions()
  try {
    await page.goto(url)
    await button(page, 'Меню').click()
    const status = page.locator('dialog p.status')
    await expect(status).toHaveText('Готово к чтению без сети', { timeout: 30000 })
    state.edition = 2
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    const reload = button(page, 'Обновить страницу')
    await expect(reload).toBeVisible({ timeout: 20000 })
    await button(page, 'Закрыть').click()
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
    })
    await button(page, /^Сначала «Отче наш»/).click()
    await button(page, 'Начать правило').click()
    await button(page, 'Меню').click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(reload).toHaveCount(0)
    await expect(status).toHaveText('Готово к чтению без сети')
    await page.getByRole('dialog').getByRole('button', { name: 'Настройки чтения' }).click()
    await button(page, 'Установка и помощь').click()
    await expect(page.locator('dialog [role=status]')).toHaveText('Готово к чтению без сети')
  } finally {
    close()
  }
})

test('Прерванная первая загрузка повторяется при восстановлении связи', async ({ page }) => {
  const { url, state, close } = await editions()
  try {
    state.interrupt = true
    await page.goto(url)
    await button(page, 'Меню').click()
    const status = page.locator('dialog p.status')
    await expect(status).toContainText('Не удалось подготовить чтение без сети', { timeout: 20000 })
    expect(state.interruptions).toBeGreaterThan(0)
    state.interrupt = false
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(status).toHaveText('Готово к чтению без сети', { timeout: 20000 })
    state.offline = true
    await page.reload()
    await allIcons(page)
  } finally {
    close()
  }
})

test('Одна вкладка не теряет черновик при установке и обновляется по обычной перезагрузке', async ({
  page,
  context,
}) => {
  const { url, state, lazy, close } = await editions()
  const status = page.locator('dialog p.status')
  const reload = button(page, 'Обновить страницу')
  const entry = page.locator('script[type=module]')
  const saved = () => page.evaluate(() => localStorage.getItem('theotokos:reader:v1'))
  try {
    await page.goto(url)
    await button(page, 'Меню').click()
    await expect(status).toHaveText('Готово к чтению без сети', { timeout: 30000 })
    await expect(reload).toHaveCount(0)
    await button(page, 'Закрыть').click()
    await button(page, 'Другие порядки чтения').click()
    await button(page, /^На Канавке/).click()
    await button(page, 'Создать свою копию').click()
    const draft = page.getByLabel('Название последования')
    await draft.fill('Проверка обновления')
    const original = await entry.evaluate((script: HTMLScriptElement) => script.src)
    const previous = await page.waitForFunction(() => navigator.serviceWorker.controller)
    state.edition = 2
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForFunction((old) => navigator.serviceWorker.controller !== old, previous, {
      timeout: 15000,
    })
    await expect.poll(() => worker(page)).toEqual(['activated', undefined, undefined])
    await expect(page.locator('html')).toHaveAttribute('data-edition', '1')
    await expect(draft).toHaveValue('Проверка обновления')

    state.offline = true
    await context.setOffline(true)
    for (const resource of [original, lazy]) {
      expect(await page.evaluate(async (file) => (await fetch(file)).ok, resource)).toBe(true)
    }
    await button(page, 'Сохранить последование').click()
    await button(page, 'Начать правило').click()
    await button(page, /^Далее/).click()
    await button(page, 'Меню').click()
    await expect(status).toContainText('Обновите страницу')
    await expect(reload).toBeVisible()
    const before = await saved()
    expect(before).toContain('Проверка обновления')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-edition', '2')
    await expect(entry).toHaveAttribute('src', /index-v2-/)
    await button(page, 'Меню').click()
    await expect(status).toHaveText('Готово к чтению без сети')
    await expect(reload).toHaveCount(0)
    expect(await saved()).toBe(before)

    // Installed apps without browser chrome can use the explicit menu action.
    state.edition = 3
    state.offline = false
    await context.setOffline(false)
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(reload).toBeVisible({ timeout: 15000 })
    expect(await page.evaluate(async (file) => !!(await caches.match(file)), original)).toBe(false)
    state.offline = true
    await context.setOffline(true)
    await reload.click()
    await expect(page.locator('html')).toHaveAttribute('data-edition', '3')
    await expect(entry).toHaveAttribute('src', /index-v3-/)
    await expect(button(page, 'Меню')).toBeVisible()
    expect(await saved()).toBe(before)
  } finally {
    close()
  }
})

test('При смене отложенного модуля новое издание ждёт закрытия даже одного окна', async ({
  page,
  context,
}) => {
  const { url, state, lazy, close } = await editions(true)
  try {
    await page.goto(url)
    await button(page, 'Меню').click()
    const status = page.locator('dialog p.status')
    await expect(status).toHaveText('Готово к чтению без сети', { timeout: 30000 })
    state.edition = 2
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(status).toContainText('Закройте все окна', { timeout: 15000 })
    await expect(button(page, 'Обновить страницу')).toHaveCount(0)
    await expect.poll(() => worker(page)).toEqual(['activated', undefined, 'installed'])
    state.offline = true
    await context.setOffline(true)
    expect(await page.evaluate(async (file) => (await fetch(file)).ok, lazy)).toBe(true)
    await page.close()
    const updated = await context.newPage()
    await updated.goto(url)
    await expect(updated.locator('html')).toHaveAttribute('data-edition', '2')
    await expect(button(updated, 'Меню')).toBeVisible()
  } finally {
    close()
  }
})

test('Оборванная загрузка и обновление после закрытия двух окон', async ({
  context,
  page,
  browserName,
}) => {
  const { url, state, close } = await editions()
  const active = ['activated', undefined, undefined]
  try {
    await page.goto(url)
    await button(page, /^Сначала «Отче наш»/).click()
    await button(page, 'Начать правило').click()
    await button(page, /^Далее/).click()
    await button(page, /^Далее/).click()
    await button(page, /^Далее/).click()
    await expect(page.locator('.counter')).toHaveText('Молитва 2 из 10')
    await button(page, 'Меню').click()
    await button(page, /^Пяточисленные молитвы/).click()
    await button(page, /^Далее/).click()
    await button(page, /^Далее/).click()
    const otherPrayer = await page.locator('main h1').innerText()
    await button(page, 'Меню').click()
    await button(page, /^Богородичное правило/).click()
    await button(page, 'Меню').click()
    await expect(page.locator('dialog p.status')).toHaveText('Готово к чтению без сети', {
      timeout: 30000,
    })

    state.edition = 2
    state.interrupt = true
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect.poll(() => state.interruptions).toBeGreaterThan(0)
    await expect.poll(() => worker(page)).toEqual(active)
    await expect(page.locator('dialog p.status')).toHaveText('Готово к чтению без сети')
    state.offline = true
    await context.setOffline(true)
    await page.close()
    const reader = await context.newPage()
    await reader.goto(url)
    await expect(reader.locator('html')).toHaveAttribute('data-edition', '1')
    await expect(reader.locator('.counter')).toHaveText('Молитва 2 из 10')
    await allIcons(reader)

    const other = await context.newPage()
    await other.goto(url)
    await button(other, 'Меню').click()
    await expect(other.locator('dialog p.status')).toHaveText('Готово к чтению без сети')
    state.interrupt = false
    state.offline = false
    await context.setOffline(false)
    // In Playwright Firefox onLine changes without delivering the event.
    if (browserName === 'firefox') await other.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(other.locator('dialog p.status')).toContainText('Обновление готово', {
      timeout: 15000,
    })
    await expect(other.locator('dialog p.status')).toContainText('Закройте все окна')
    await expect(button(other, 'Обновить страницу')).toHaveCount(0)
    await other.close()
    await expect.poll(() => worker(reader)).toEqual(['activated', undefined, 'installed'])
    await expect(reader.locator('html')).toHaveAttribute('data-edition', '1')
    await button(reader, /^Далее/).click()
    await expect(reader.locator('.counter')).toHaveText('Молитва 3 из 10')
    state.offline = true
    await context.setOffline(true)
    await reader.close()

    const updated = await context.newPage()
    await updated.goto(url)
    await expect(updated.locator('html')).toHaveAttribute('data-edition', '2')
    await expect(updated.locator('.counter')).toHaveText('Молитва 3 из 10')
    await expect.poll(() => worker(updated)).toEqual(active)
    await allIcons(updated)
    await button(updated, 'Меню').click()
    await button(updated, /^Пяточисленные молитвы/).click()
    await expect(updated.locator('main h1')).toHaveText(otherPrayer)
  } finally {
    close()
  }
})
