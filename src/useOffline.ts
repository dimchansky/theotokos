import { useEffect, useState } from 'react'
import { reader as t } from './content'
import { updates } from './content/offline.ru'

export function useOffline() {
  const [status, set] = useState(t.preparing)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      set(t.offlineError)
      return
    }
    const base = import.meta.env.BASE_URL
    const scope = new URL(base, location.origin).href
    const service = navigator.serviceWorker
    let registration: ServiceWorkerRegistration | undefined
    let watched: ServiceWorker | null = null
    let checking = false
    let disposed = false

    function sync() {
      if (disposed || !registration) return
      const { installing, waiting, active } = registration
      const worker = installing ?? waiting ?? active
      if (worker !== watched) {
        watched?.removeEventListener('statechange', sync)
        watched = worker
        worker?.addEventListener('statechange', sync)
      }
      if (active?.state !== 'activated') set(worker ? t.preparing : t.offlineError)
      else if (waiting?.state === 'installed') set(`${t.ready}. ${updates.waiting}`)
      else if (installing) set(`${t.ready}. ${updates.downloading}`)
      else set(t.ready)
    }

    function observe(reg: ServiceWorkerRegistration) {
      if (disposed) return
      registration?.removeEventListener('updatefound', sync)
      registration = reg
      reg.addEventListener('updatefound', sync)
      sync()
    }

    async function check() {
      if (checking || disposed || document.visibilityState === 'hidden') return
      checking = true
      try {
        if (!registration) {
          // A broader service worker on the same Pages domain is not our offline copy.
          const current = await service.getRegistration(scope)
          if (current?.scope === scope) observe(current)
        }
        if (disposed || registration?.installing) return
        if (registration?.active) {
          if (navigator.onLine) await registration.update()
        } else {
          observe(await service.register(`${base}sw.js`, { scope, updateViaCache: 'none' }))
        }
      } catch {
        // A failed update must not invalidate an existing offline edition.
        if (!disposed && !registration?.active) set(t.offlineError)
      } finally {
        checking = false
      }
    }

    void check()
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      registration?.removeEventListener('updatefound', sync)
      watched?.removeEventListener('statechange', sync)
    }
  }, [])
  return status
}
