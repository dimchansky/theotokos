import { strFromU8, strToU8, zipSync } from 'fflate'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { importBook } from './book'

// Synthetic chapters and JPEG headers only. No local book is needed in CI.
function fixture() {
  const files: Record<string, Uint8Array<ArrayBuffer>> = { mimetype: strToU8('application/epub+zip') }
  function page(name: string, body: string) {
    files[`OEBPS/Text/${name}.xhtml`] = strToU8(`<html><body>${body}</body></html>`)
  }
  const paragraphs = '<p>A</p><p>B</p><p>C</p>'
  page('OtcheNash', `<h2>Title</h2>${paragraphs}`)
  page('Description', `<h1>Title</h1><p>D</p>${paragraphs}${paragraphs}`)
  page('MolitvaZaDuhOtca', `<h2>Title</h2>${paragraphs}`)
  page('Molitva', `<h2>Title</h2>${paragraphs}`)
  for (let i = 1; i <= 15; i++) {
    const n = String(i).padStart(2, '0')
    const header = `<h2>${i}. Test</h2><div><img src="../Images/icon${n}.jpg"/></div><p><i>Topic</i></p>`
    const hymn = i === 7 || i === 8 ? '' : '<h3><b>Heading</b></h3>'
    const note = '<p>Note</p>'
    const extra = i === 9 ? note + note : i === 4 || i === 15 ? note : ''
    const body = i === 13 ? `${note}${hymn}<p>Verse</p><p>Psalm</p>` : `${hymn}${extra}<p>Verse</p>`
    page(`Desiatok${n}`, `${header}${body}<p><b>Request <i>${i}</i></b></p>`)
    if (i !== 15) page(`Desiatok${n}details`, '<p><i>Story</i></p><p>Source</p>')
    files[`OEBPS/Images/icon${n}.jpg`] = new Uint8Array([
      0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 20, 0, 20, 1, 1, 17, 0, 0xff, 0xd9,
    ])
  }
  return files
}

function archive(files: ReturnType<typeof fixture>) {
  return new File([zipSync(files)], 'local.epub')
}

afterEach(() => vi.unstubAllGlobals())

describe('local EPUB import', () => {
  it('keeps only plain text, distinguishes captions from prayers and decodes each icon locally', async () => {
    const close = vi.fn()
    vi.stubGlobal('createImageBitmap', async () => ({ close }))
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const files = fixture()
    files['OEBPS/Images/cover.jpg'] = strToU8('ignored')
    files['OEBPS/Text/Desiatok15details.xhtml'] = strToU8('ignored')
    const book = await importBook(archive(files))
    expect(fetch).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalledTimes(15)
    expect(book.images).toHaveLength(15)
    expect(book.images.every((blob) => blob.type === 'image/jpeg')).toBe(true)
    expect(book.common).toEqual({
      father: 'B',
      doors: 'C',
      hail: 'D',
      spiritual: 'A\n\nB\n\nC',
      closing: 'A\n\nB\n\nC',
    })
    expect(book.decades).toHaveLength(15)
    for (const [i, d] of book.decades.entries()) {
      expect(d.title).toBe('Test')
      expect(d.story).toBe(i === 14 ? '' : 'Story\n\nSource')
      expect(d.petition).toBe(`Request ${i + 1}`)
      expect(d.hymn).toBe(i === 12 ? 'Verse\n\nPsalm' : 'Verse')
    }
  })

  it('joins known split words only in their prayer, preserving letters and accents', async () => {
    vi.stubGlobal('createImageBitmap', async () => ({ close: vi.fn() }))
    const files = fixture()
    function replace(chapter: string, from: string, to: string) {
      const path = `OEBPS/Text/${chapter}.xhtml`
      files[path] = strToU8(strFromU8(files[path]).replace(from, to))
    }
    replace('Desiatok04', 'Verse', 'Бого избран ней')
    replace('Desiatok08', 'Verse', 'О трока, О Ма́ти!')
    replace('Desiatok09', 'Verse', 'А гнца А гнице, по следова́ше')
    replace('Desiatok09', 'Request', 'Богоро́ дице,')
    replace('Desiatok10', 'Verse', 'пре греше́ний')
    replace('Desiatok12', 'Verse', 'со твори́вый')
    replace('Desiatok13', 'Verse', 'И же прему́дры, Чело веко лю́бче')
    replace('Desiatok13', 'Psalm', 'И же')
    replace('Desiatok13details', 'Story', 'И же прему́дры')
    replace('Molitva', '<p>A</p>', '<p>Воз величе́нная! Ей же</p>')
    const { decades, common } = await importBook(archive(files))
    expect(decades[3].hymn).toBe('Богоизбранней')
    expect(decades[7].hymn).toBe('Отрока, О Ма́ти!')
    expect(decades[8].hymn).toBe('Агнца Агнице, последова́ше')
    expect(decades[8].petition).toBe('Богоро́дице, 9')
    expect(decades[9].hymn).toBe('прегреше́ний')
    expect(decades[11].hymn).toBe('сотвори́вый')
    expect(decades[12].hymn).toBe('Иже прему́дры, Человеколю́бче\n\nИ же')
    expect(decades[12].story).toBe('И же прему́дры\n\nSource')
    expect(common.closing).toBe('Возвеличе́нная! Ей же\n\nB\n\nC')
  })

  it('rejects invalid archives and incomplete chapters', async () => {
    await expect(importBook(new File(['no archive'], 'wrong.epub'))).rejects.toThrow('EPUB')
    const files = fixture()
    delete files['OEBPS/Text/Desiatok01details.xhtml']
    await expect(importBook(archive(files))).rejects.toThrow('EPUB')
  })

  it.each([
    ['OEBPS/Text/Desiatok01details.xhtml', '<body><p><img src="https://example.org/"/></p></body>'],
    ['OEBPS/Text/Desiatok01details.xhtml', '<body><p><script>1</script></p></body>'],
    ['OEBPS/Text/Desiatok01details.xhtml', `<body><p>${'x'.repeat(17000)}</p></body>`],
    ['OEBPS/Images/icon01.jpg', '<svg/>'],
  ])('rejects unsafe input in %s before decoding', async (path, data) => {
    const decode = vi.fn()
    vi.stubGlobal('createImageBitmap', decode)
    const files = fixture()
    files[path] = strToU8(data)
    await expect(importBook(archive(files))).rejects.toThrow('EPUB')
    expect(decode).not.toHaveBeenCalled()
  })
})
