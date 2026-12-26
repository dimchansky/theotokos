import { useEffect, useState } from 'react'
import { reader as t } from './content'
import { updates } from './content/offline.ru'

const messages = {
  preparing: t.preparing,
  error: t.offlineError,
  ready: t.ready,
  downloading: `${t.ready}. ${updates.downloading}`,
  waiting: `${t.ready}. ${updates.waiting}`,
  available: `${t.ready}. ${updates.available}`,
}

export function useOffline(unsaved: boolean) {
  const [status, set] = useState<keyof typeof messages>('preparing')
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      set('error')
      return
    }
    const base = import.meta.env.BASE_URL
    const scope = new URL(base, location.origin).href
    const script = new URL('sw.js', scope).href
    const service = navigator.serviceWorker
    let controller = service.controller
    let updated = false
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
      if (active?.state !== 'activated') set(worker ? 'preparing' : 'error')
      else if (waiting?.state === 'installed') set('waiting')
      else if (installing) set('downloading')
      else set(updated ? 'available' : 'ready')
    }

    function controllerChanged() {
      // The first claim also emits this event. Only offer a refresh when
      // our worker replaced another edition controlling this very document.
      const next = service.controller
      if (controller?.scriptURL === script && next?.scriptURL === script && controller !== next) {
        updated = true
      }
      controller = next
      sync()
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
          observe(await service.register(script, { scope, updateViaCache: 'none' }))
        }
      } catch {
        // A failed update must not invalidate an existing offline edition.
        if (!disposed && !registration?.active) set('error')
      } finally {
        checking = false
      }
    }

    service.addEventListener('controllerchange', controllerChanged)
    void check()
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    return () => {
      disposed = true
      service.removeEventListener('controllerchange', controllerChanged)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      registration?.removeEventListener('updatefound', sync)
      watched?.removeEventListener('statechange', sync)
    }
  }, [])
  // Don't suggest closing or refreshing a window holding unsaved progress.
  if (unsaved && (status === 'waiting' || status === 'available')) {
    return { status: messages.ready, canReload: false }
  }
  return { status: messages[status], canReload: status === 'available' }
}
