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
  } catch (error) {
    // WebKit can leave the first failed installation's cache unwritable.
    // Only discard that partial cache if there is no active edition to protect.
    if (!self.registration.active) await caches.delete(cacheNames.precache)
    throw error
  }
}

self.addEventListener('install', (event) => event.waitUntil(install(event)))
// Never force activation over an open prayer. Only the new active worker
// may remove superseded revisions after the last previous window closes.
self.addEventListener('activate', precache.activate)
clientsClaim()
registerRoute(new PrecacheRoute(precache))
const index = new URL('index.html', self.registration.scope).href
registerRoute(
  new NavigationRoute(precache.createHandlerBoundToURL(index), { allowlist: [/^\/theotokos\//] }),
)
