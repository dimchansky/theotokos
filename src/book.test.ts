import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import reference from './book.sha256.json'
import { five, fiveIntroduction, worthy } from './content/five'
import { bookPsalm, common, decades, introduction, openingNotice } from './content/rule'

// The reference was collated separately from the original XHTML and JPEGs.
// Neither tools/book.py nor the test runner writes this file. See docs/prayers.md.
function digest(value: string | Buffer) {
  return createHash('sha256').update(value).digest('hex')
}
function fields(...values: string[]) {
  return digest(values.join('\u001f'))
}
function fingerprint(d: (typeof decades)[number]) {
  return fields(d.title, d.intention, d.hymnTitle, d.source, d.hymn, d.petition, d.story)
}
function picture(name: string) {
  return digest(readFileSync(`public/icons/${name}.jpg`))
}

describe('Сверка с исходной книгой', () => {
  it('сохраняет оба предисловия и полные тексты общих молитв', () => {
    expect(fields(...introduction)).toBe(reference.introduction)
    expect(fields(...fiveIntroduction)).toBe(reference.fiveIntroduction)
    expect(
      fields(openingNotice, common.father, common.doors, common.hail, common.spiritual, common.closing),
    ).toBe(reference.common)
    expect(common.spiritual.split('\n\n')).toHaveLength(3)
    expect(common.closing.split('\n\n')).toHaveLength(3)
    expect(common.hail).toBe(introduction[0])
    expect(common.hail).toContain('благослове́нна')
  })

  it('сверяет каждое чтение, указание, прошение и рассказ вместе с подписью источника', () => {
    expect(decades.map(fingerprint)).toEqual(reference.decades)
    expect(decades.filter((d) => d.story)).toHaveLength(14)
    expect(decades[14].story).toBe('')
    expect(decades.flatMap((d, i) => (d.source ? [i + 1] : []))).toEqual([4, 9, 15])
    expect(decades[6].hymn).toContain('Бог явися в сени')
    expect(decades[7].hymn).toMatch(/^О Ма́ти на́ша Прекра́сная!/)
    expect(fields(bookPsalm)).toBe(reference.psalm)
    expect(decades[12].hymn.split(bookPsalm)).toHaveLength(2)
  })

  it('сверяет порядок, тексты и расположение указаний Пяточисленных молитв', () => {
    expect(five.map((s) => fields(s.beforeNote ?? '', s.text, s.note ?? ''))).toEqual(reference.five)
    expect(five.map((s) => s.part).join('')).toBe('000000011122233344455566666666')
    expect(new Set(five.map((s) => s.id)).size).toBe(30)
    expect(five.filter((s) => s.note === '(Поклон.)')).toHaveLength(8)
    expect(five.filter((s) => s.beforeNote === 'По сем:')).toHaveLength(2)
    expect(five.filter((s) => s.text.includes('Я́ко Твое́ есть Ца́рство'))).toHaveLength(5)
    expect(five.filter((s) => s.text === common.hail)).toHaveLength(5)
    expect(five[3].text).toContain('светы́х')
    expect(five[23].title).toBe('Земные радости')
    expect(five[24].title).toBe('Небесные радости')
    for (const step of five.slice(23, 25)) expect(step.text.match(/^Ра́дуйся,/gm)).toHaveLength(7)
    expect(five[24].text).toContain('просиява́ющая')
    expect(five[25].text).toContain('препросла́вленно')
    expect(five[27].id).toBe('image')
    expect(five[28].id).toBe('worthy')
    expect(five[28].text).toBe(worthy)
  })

  it('сверяет файлы 15 икон и обеих заставок по ссылкам в главах', () => {
    expect(Object.keys(reference.icons)).toHaveLength(17)
    for (const [name, expected] of Object.entries(reference.icons)) {
      expect(picture(name), name).toBe(expected)
    }
  })

  it('отвергает утрату ударения или конца абзаца, перестановку молитв и изображений', () => {
    const [one, two] = decades
    const altered = [
      { ...one, hymn: one.hymn.replace('\u0301', '') },
      { ...one, story: one.story.slice(0, -1) },
      { ...one, petition: two.petition },
    ]
    for (const d of altered) expect(fingerprint(d)).not.toBe(reference.decades[0])
    expect(fingerprint({ ...two, petition: one.petition })).not.toBe(reference.decades[1])
    expect(picture('02')).not.toBe(reference.icons['01'])
    expect(picture('01')).not.toBe(reference.icons['02'])
  })
})

it('maps the distinct readings in the fourth and thirteenth decades to the book', async () => {
  const { details } = await import('./Orders')
  expect(fields(details('psalm', 12).text)).toBe(reference.psalm)
  expect(fields('По сем:', details('worthy', 3).text, '')).toBe(reference.five[28])
})
