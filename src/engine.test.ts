import { describe, expect, it } from 'vitest'
import { presets } from './content/ru'
import { advance, sequence, validPlan } from './engine'

function plan(id: string) {
  const found = presets.find((p) => p.id === id)
  if (!found) throw Error(id)
  return found
}
describe('reading plans', () => {
  for (const plan of presets)
    it(`${plan.id} has 15 complete decades`, () => {
      expect(validPlan(plan)).toBe(true)
      const steps = sequence(plan)
      for (let decade = 0; decade < 15; decade++)
        expect(steps.filter((s) => s.decade === decade && s.bead).map((s) => s.bead)).toEqual([
          1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
        ])
      expect(advance(0, -1, steps.length)).toBe(0)
      expect(advance(steps.length, 1, steps.length)).toBe(steps.length)
      expect(steps[advance(steps.length, -1, steps.length)]).toEqual(steps.at(-1))
    })
  it('orders prayers on both sides of a decade', () => {
    expect(
      sequence(plan('mp'))
        .slice(10, 15)
        .map((s) => s.item),
    ).toEqual(['hail', 'hymn', 'doors', 'petition', 'father'])
    expect(
      sequence(plan('az'))
        .slice(10, 15)
        .map((s) => s.item),
    ).toEqual(['hail', 'hymn', 'petition', 'doors', 'father'])
    expect(
      sequence(plan('kanavka'))
        .slice(9, 13)
        .map((s) => s.item),
    ).toEqual(['hail', 'father', 'doors', 'hail'])
    const short = sequence(plan('short'))
    expect(short.filter((s) => s.section !== 'each').map((s) => s.item)).toEqual([
      'father',
      'doors',
      'doors',
    ])
    expect(short.find((s) => s.item === 'psalm')?.decade).toBe(12)
  })
  it('applies exceptions to one decade only', () => {
    const plan = structuredClone(presets.find((p) => p.id === 'mp') ?? presets[0])
    plan.exceptions[1] = ['hail', { title: 'Test', text: 'My text' }]
    expect(sequence(plan)[24].item).toEqual({ title: 'Test', text: 'My text' })
    expect(sequence(plan)[25].item).toBe('father')
    plan.exceptions[1].push('hail')
    expect(validPlan(plan)).toBe(false)
  })
})

it('checks the complete order of each variant against its reading instructions', () => {
  const repetitions = Array(10).fill('hail')
  const common = ['father', 'doors', 'spiritual']
  const special = ['hymn', 'petition']
  const intro = ['father', 'doors']
  const orders: Record<string, [string[], string[], string[]]> = {
    'book-common': [intro, ['hail', ...common, ...special], ['closing']],
    'book-hymn': [intro, ['hail', ...special, ...common], ['closing']],
    mp: [[], ['father', 'hail', 'hymn', 'doors', 'petition'], []],
    az: [[], ['father', 'hail', 'hymn', 'petition', 'doors'], []],
    short: [intro, ['hail', 'petition'], ['doors']],
    kanavka: [[], ['hail', 'father', 'doors'], []],
    extended: [common, ['hail', ...special], []],
  }
  expect(presets.map((p) => p.id).sort()).toEqual(Object.keys(orders).sort())
  for (const [id, [before, each, after]] of Object.entries(orders)) {
    const steps = sequence(plan(id))
    const expected = [...before]
    for (let d = 1; d <= 15; d++)
      for (const item of each) {
        if (item === 'hail') expected.push(...repetitions)
        else if (d === 4 && ['mp', 'az'].includes(id) && item === 'hymn') expected.push('worthy')
        else {
          if (d === 13 && id === 'short') expected.push('psalm')
          expected.push(item)
        }
      }
    expect(
      steps.map((s) => s.item),
      id,
    ).toEqual([...expected, ...after])
    if (id.startsWith('book-')) {
      expect(steps).toHaveLength(228)
      for (const [item, count] of Object.entries({
        hail: 150,
        father: 16,
        doors: 16,
        spiritual: 15,
        hymn: 15,
        petition: 15,
        closing: 1,
      })) {
        expect(steps.filter((s) => s.item === item)).toHaveLength(count)
      }
    }
  }
})
