/// <reference lib="webworker" />

import { cacheNames, clientsClaim, setCacheNameDetails } from 'workbox-core'
import { PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Parameters<PrecacheController['addToCacheList']>[0]
}

// Keep the scope-specific cache used by the previous generated worker.
setCacheNameDetails({ prefix: 'theotokos' })
const precache = new PrecacheController()
precache.addToCacheList(self.__WB_MANIFEST)
const scope = self.registration.scope
const index = new URL('index.html', scope).href

function isEntry(url: string) {
  return url.startsWith(scope) && /^assets\/index-[\w-]+\.(?:js|css)$/.test(url.slice(scope.length))
}

async function windows() {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return clients.filter((client) => client.url.startsWith(scope))
}

function compatible(keys: Set<string>) {
  // The document has its own JS and CSS. Everything it can request later
  // (including lazy imports and fonts) must still have a route offline.
  for (const key of keys) {
    const url = new URL(key)
    url.searchParams.delete('__WB_REVISION__')
    if (!isEntry(url.href) && !precache.getCacheKeyForURL(url.href)) return false
  }
  return true
}

async function install(event: ExtendableEvent) {
  try {
    await precache.install(event)
    // An interrupted 200 response can leave the revision absent in Firefox
    // even when Workbox resolves install(). Check persisted keys, not requests.
    const cache = await caches.open(cacheNames.precache)
    const keys = new Set((await cache.keys()).map((request) => request.url))
    for (const key of precache.getURLsToCacheKeys().values()) {
      if (!keys.has(key)) throw new Error(`Incomplete offline edition: ${key}`)
    }
    // Take over future navigations without reloading the current document.
    // Multiple windows keep the normal waiting lifecycle.
    if (self.registration.active && compatible(keys) && (await windows()).length === 1) {
      await self.skipWaiting()
    }
  } catch (error) {
    // WebKit can leave the first failed installation's cache unwritable.
    // Only discard that partial cache if there is no active edition to protect.
    if (!self.registration.active) await caches.delete(cacheNames.precache)
    throw error
  }
}

async function activate(event: ExtendableEvent) {
  // A refresh racing activation may have received the old HTML but not
  // its entry files. Keep only the entries referenced by cached documents.
  // Workbox removes the old HTML now and these entries next time.
  if ((await windows()).length) {
    const cache = await caches.open(cacheNames.precache)
    const pages = await cache.matchAll(index, { ignoreSearch: true })
    const sources = await Promise.all(pages.map((page) => page.text()))
    for (const { url } of await cache.keys()) {
      if (!isEntry(url) || precache.getCacheKeyForURL(url)) continue
      if (sources.some((html) => html.includes(url.slice(scope.length)))) {
        precache.addToCacheList([{ url, revision: null }])
      }
    }
  }
  await precache.activate(event)
}

self.addEventListener('install', (event) => event.waitUntil(install(event)))
self.addEventListener('activate', (event) => event.waitUntil(activate(event)))
clientsClaim()
registerRoute(new PrecacheRoute(precache))
// The worker can restart between activation and the pending asset requests.
registerRoute(
  ({ url }) => isEntry(url.href),
  async ({ request }) =>
    (await caches.match(request, { cacheName: cacheNames.precache })) ?? fetch(request),
)
registerRoute(
  new NavigationRoute(precache.createHandlerBoundToURL(index), { allowlist: [/^\/theotokos\//] }),
)
