import { describe, expect, it } from 'vitest'
import { presets } from './content/ru'
import { advance, sequence, validPlan } from './engine'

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
      sequence(presets[0])
        .slice(10, 15)
        .map((s) => s.item),
    ).toEqual(['hail', 'hymn', 'doors', 'petition', 'father'])
    expect(
      sequence(presets[1])
        .slice(10, 15)
        .map((s) => s.item),
    ).toEqual(['hail', 'hymn', 'petition', 'doors', 'father'])
    expect(
      sequence(presets[2])
        .slice(9, 13)
        .map((s) => s.item),
    ).toEqual(['hail', 'father', 'doors', 'hail'])
    const short = sequence(presets[3])
    expect(short.filter((s) => s.section !== 'each').map((s) => s.item)).toEqual([
      'father',
      'doors',
      'doors',
    ])
    expect(short.find((s) => s.item === 'psalm')?.decade).toBe(12)
  })
  it('applies exceptions to one decade only', () => {
    const plan = structuredClone(presets[0])
    plan.exceptions[1] = ['hail', { title: 'Test', text: 'My text' }]
    expect(sequence(plan)[24].item).toEqual({ title: 'Test', text: 'My text' })
    expect(sequence(plan)[25].item).toBe('father')
    plan.exceptions[1].push('hail')
    expect(validPlan(plan)).toBe(false)
  })
})
