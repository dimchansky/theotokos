export type Kind =
  'hail' | 'father' | 'doors' | 'spiritual' | 'closing' | 'petition' | 'hymn' | 'psalm' | 'worthy'
export type Personal = { title: string; text: string }
export type Item = Kind | Personal
export type Plan = {
  id: string
  name: string
  before: Item[]
  each: Item[]
  after: Item[]
  exceptions: Record<number, Item[]>
}
export type Step = {
  position: number
  section: 'before' | 'each' | 'after'
  decade: number
  item: Item
  bead?: number
}
export function sequence(plan: Plan): Step[] {
  const steps: Step[] = []
  function insert(section: Step['section'], decade: number, items: Item[]) {
    for (const item of items) {
      if (item === 'hail') {
        for (let bead = 1; bead <= 10; bead++)
          steps.push({ position: steps.length, section, decade, item, bead })
      } else steps.push({ position: steps.length, section, decade, item })
    }
  }
  insert('before', 0, plan.before)
  for (let i = 0; i < 15; i++) insert('each', i, plan.exceptions[i] ?? plan.each)
  insert('after', 14, plan.after)
  return steps
}
export function advance(position: number, delta: number, length: number) {
  return Math.max(0, Math.min(position + delta, length))
}
export function validPlan(plan: Plan) {
  const validItem = (item: Item) =>
    typeof item === 'string' || Boolean(item.title.trim() && item.text.trim())
  const validGroup = (items: Item[]) =>
    items.filter((item) => item === 'hail').length === 1 && items.every(validItem)
  return (
    Boolean(plan.name.trim()) &&
    plan.before.every(validItem) &&
    plan.after.every(validItem) &&
    validGroup(plan.each) &&
    Object.values(plan.exceptions).every(validGroup)
  )
}
