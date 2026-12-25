import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { expect, type Page, test } from '@playwright/test'

// Serve the production build on its own origin. Change only Workbox revisions
// and the page marker, so the real worker must fetch the largest icon again.
async function editions() {
  const files = new Set(readdirSync('dist', { recursive: true, encoding: 'utf8' }))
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
  const state = { next: false, interrupt: false, interruptions: 0, offline: false }
  const server = createServer((req, res) => {
    // A worker's network stack may bypass the page's offline emulation.
    if (state.offline) return res.destroy()
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const name = url.pathname.replace(/^\/theotokos\//, '') || 'index.html'
    if (!files.has(name) || !mime[extname(name)]) return res.writeHead(404).end()
    const data = readFileSync(join('dist', name))
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', mime[extname(name)])
    if (name === 'index.html') {
      return res.end(data.toString().replace('<html ', `<html data-edition="${state.next ? 2 : 1}" `))
    }
    if (name === 'sw.js' && state.next) {
      const release = data
        .toString()
        .replace(/"revision":"(?=[^"]+","url":"(?:index\.html|icons\/12\.jpg)")/g, '"revision":"next-')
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

    state.next = true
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
