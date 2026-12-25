import { describe, expect, it } from 'vitest'
import { five, presets } from './content'
import { backup, fivePosition, readBackup, restore } from './storage'

describe('restoring local data', () => {
  it('uses the stable ID after an insertion, including repeated prayers', () => {
    const withMore = [{ id: 'extra' }, ...five]
    for (let i = 0; i < five.length; i++) {
      expect(fivePosition(five[i].id, i, withMore)).toBe(i + 1)
      expect(fivePosition(undefined, i)).toBe(i)
    }
    expect(fivePosition('done', five.length, withMore)).toBe(withMore.length)
  })
  it('backs up only preferences and valid personal sequences', () => {
    const state = { ...restore(), plans: [{ ...presets[0], id: '190-222', name: 'Копия' }], index: 18 }
    const text = backup(state)
    expect(readBackup(text).plans).toEqual(state.plans)
    expect(readBackup(text)).not.toHaveProperty('index')
    expect(readBackup(text)).not.toHaveProperty('active')
    for (const sample of [
      text.replace('190-222', 'mp'),
      text.replace('"hail"', '"forged"'),
      text.replace('"hail"', '"father"'),
      text.replace('"size": 100', '"size": -4'),
      text.replace('"size": 100', '"size": 175'),
      '{}',
      '{',
    ]) {
      expect(() => readBackup(sample)).toThrow()
    }
  })
})
