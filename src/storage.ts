import { five, names, presets } from './content'
import { type Item, type Kind, type Plan, sequence, validPlan } from './engine'

export type SettingsData = {
  plans: Plan[]
  icon: boolean
  vertical: boolean
  hidden: Kind[]
  size: number
  theme: 'auto' | 'light' | 'dark' | 'pine'
}
export type State = SettingsData & {
  chosen: boolean
  active: Plan
  index: number
  fiveIndex: number
  bookmark?: number
  fiveBookmark?: number
  isFive: boolean
}
export type Update = (patch: Partial<State>) => boolean
const key = 'theotokos:reader:v1'
const initial: State = {
  chosen: false,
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

const kinds = new Set(Object.keys(names))
const isKind = (k: unknown): k is Kind => typeof k === 'string' && kinds.has(k)
function checkPlan(plan: Plan) {
  const validItems = (items: Item[], each = false) =>
    Array.isArray(items) &&
    items.every((i) =>
      isKind(i)
        ? each || !['hymn', 'petition', 'hail'].includes(i)
        : !!i && typeof i === 'object' && typeof i.title === 'string' && typeof i.text === 'string',
    )
  return (
    plan &&
    typeof plan.id === 'string' &&
    !!plan.id &&
    typeof plan.name === 'string' &&
    validItems(plan.before) &&
    validItems(plan.after) &&
    validItems(plan.each, true) &&
    plan.exceptions &&
    typeof plan.exceptions === 'object' &&
    !Array.isArray(plan.exceptions) &&
    Object.entries(plan.exceptions).every(
      ([d, v]) => /^(?:[0-9]|1[0-4])$/.test(d) && validItems(v, true),
    ) &&
    validPlan(plan)
  )
}
function checkSettings(data: SettingsData) {
  return (
    data &&
    typeof data.icon === 'boolean' &&
    typeof data.vertical === 'boolean' &&
    Number.isInteger(data.size) &&
    data.size % 10 === 0 &&
    data.size >= 80 &&
    data.size <= 180 &&
    ['auto', 'light', 'dark', 'pine'].includes(data.theme) &&
    Array.isArray(data.hidden) &&
    data.hidden.every((k) => ['father', 'doors', 'hail'].includes(k)) &&
    Array.isArray(data.plans) &&
    data.plans.every(
      (p) => checkPlan(p) && /^[0-9a-f-]+$/i.test(p.id) && !presets.some((q) => q.id === p.id),
    ) &&
    new Set(data.plans.map((p) => p.id)).size === data.plans.length
  )
}
function preferences({ plans, icon, vertical, hidden, size, theme }: SettingsData): SettingsData {
  return { plans, icon, vertical, hidden, size, theme }
}
export function backup(state: State) {
  return JSON.stringify({ format: 'theotokos-settings-v1', data: preferences(state) }, null, 2)
}
export function readBackup(source: string) {
  const file = JSON.parse(source)
  if (file?.format !== 'theotokos-settings-v1' || !checkSettings(file.data))
    throw new Error('Invalid settings')
  return preferences(file.data)
}

const positionId = (i: number) => (i === five.length ? 'done' : five[i]?.id)
export function fivePosition(id: string | undefined, index: number, items: { id: string }[] = five) {
  if (id === 'done') return items.length
  const match = items.findIndex((p) => p.id === id)
  return match < 0 ? Math.min(items.length, Math.max(0, Number.isInteger(index) ? index : 0)) : match
}
export function restore(): State {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !checkPlan(data.active) || !checkSettings(data)) return initial
    const cap = sequence(data.active).length
    const position = (n: number) => (Number.isInteger(n) && n >= 0 && n <= cap ? n : 0)
    return {
      ...preferences(data),
      chosen: data.chosen ?? true, // Older releases already had a selected order.
      active: data.active,
      index: position(data.index),
      isFive: !!data.isFive,
      fiveIndex: fivePosition(data.fiveId, data.fiveIndex),
      bookmark: data.bookmark === undefined ? undefined : position(data.bookmark),
      fiveBookmark:
        data.fiveBookmark === undefined
          ? undefined
          : fivePosition(data.fiveBookmarkId, data.fiveBookmark),
    }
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
    localStorage.setItem(
      key,
      JSON.stringify({
        ...state,
        fiveId: positionId(state.fiveIndex),
        fiveBookmarkId: state.fiveBookmark === undefined ? undefined : positionId(state.fiveBookmark),
      }),
    )
    return true
  } catch {
    return false
  }
}
