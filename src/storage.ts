import Dexie from 'dexie'
import type { LocalBook } from './book'
import { presets } from './content'
import type { Kind, Plan } from './engine'

export type State = {
  active: Plan
  plans: Plan[]
  index: number
  fiveIndex: number
  isFive: boolean
  icon: boolean
  vertical: boolean
  hidden: Kind[]
  size: number
  theme: 'auto' | 'light' | 'dark' | 'pine'
}
const key = 'theotokos:reader:v1'
const initial: State = {
  active: presets[0],
  plans: [],
  index: 0,
  fiveIndex: 0,
  isFive: false,
  icon: false,
  vertical: false,
  hidden: [],
  size: 100,
  theme: 'auto',
}
export function restore(): State {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(key) ?? '{}') }
  } catch {
    return initial
  }
}
export function observe(replace: (state: State) => void) {
  const refresh = () => replace(restore())
  function update(event: StorageEvent) {
    if (event.key === key) refresh()
  }
  window.addEventListener('storage', update)
  window.addEventListener('pageshow', refresh)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener('pageshow', refresh)
  }
}
export function save(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
const db = new Dexie('theotokos-reader')
// WebKit private contexts may reject Blob records in IndexedDB.
// Store binary buffers separately but commit the entire edition atomically.
db.version(1).stores({ texts: '', pictures: '' })
const texts = db.table<Omit<LocalBook, 'images'>, string>('texts')
const pictures = db.table<ArrayBuffer, number>('pictures')
export const books = {
  async put({ images, ...text }: LocalBook) {
    const data = await Promise.all(images.map((image) => image.arrayBuffer()))
    await db.transaction('rw', texts, pictures, async () => {
      await texts.put(text, 'epub')
      await pictures.bulkPut(
        data,
        data.map((_, i) => i),
      )
    })
  },
  get(): Promise<LocalBook | undefined> {
    return db.transaction('r', texts, pictures, async () => {
      const text = await texts.get('epub')
      if (!text) return
      const data = await pictures.toArray()
      if (data.length !== 15) throw new Error('Incomplete book')
      return { ...text, images: data.map((bytes) => new Blob([bytes], { type: 'image/jpeg' })) }
    })
  },
  async delete() {
    await db.transaction('rw', texts, pictures, async () => {
      await texts.clear()
      await pictures.clear()
    })
  },
}
export type Update = (patch: Partial<State>) => void
