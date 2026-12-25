import { useEffect, useState } from 'react'
import { reader as t } from './content'
export function useOffline() {
  const [status, set] = useState(t.preparing)
  useEffect(() => {
    const fail = () => set(t.offlineError)
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      fail()
      return
    }
    const base = import.meta.env.BASE_URL
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then((reg) => {
        const watch = () => {
          const worker = reg.installing
          if (!worker) return
          worker.addEventListener('statechange', () => {
            if (worker.state === 'redundant' && !reg.active) fail()
          })
        }
        reg.addEventListener('updatefound', watch)
        watch()
        return navigator.serviceWorker.ready
      })
      .then((reg) => {
        if (reg.scope === new URL(base, location.origin).href) set(t.ready)
        else fail()
      })
      .catch(fail)
  }, [])
  return status
}
