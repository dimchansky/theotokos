import { unzipSync } from 'fflate'
import type { common, decades } from './content/rule'

export type LocalBook = { images: Blob[]; common: typeof common; decades: typeof decades }

const mib = 1024 * 1024
const numbers = Array.from({ length: 15 }, (_, i) => String(i + 1).padStart(2, '0'))
const chapter = (name: string) => `OEBPS/Text/${name}.xhtml`
const icon = (n: string) => `OEBPS/Images/icon${n}.jpg`
const errorMessage =
  'Не удалось прочитать книгу. Выберите целый EPUB «Богородичное правило. Пяточисленные молитвы» с 15 иконами.'

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error(errorMessage)
}

function extract(bytes: Uint8Array) {
  const wanted = new Set([
    'mimetype',
    ...['Description', 'OtcheNash', 'MolitvaZaDuhOtca', 'Molitva'].map(chapter),
    ...numbers.map(icon),
    ...numbers.map((n) => chapter(`Desiatok${n}`)),
    ...numbers.slice(0, 14).map((n) => chapter(`Desiatok${n}details`)),
  ])
  let count = 0
  let total = 0
  const seen = new Set<string>()
  const files = unzipSync(bytes, {
    filter({ name, size, originalSize, compression }) {
      check(++count <= 128)
      if (!wanted.has(name)) return false
      const limit = name.endsWith('.jpg') ? 8 * mib : 16 * 1024
      total += originalSize
      check(!seen.has(name) && size <= limit && originalSize <= limit && total <= 32 * mib)
      check(originalSize > 0 && (compression === 8 || (compression === 0 && size === originalSize)))
      seen.add(name)
      return true
    },
  })
  check(seen.size === wanted.size)
  return files
}

// Recognise only the book's plain paragraphs and headings. Never load a document,
// resolve entities, visit a reference, or pass markup to the browser's HTML parser.
function blocks(xml: string, layout: string | RegExp) {
  const body = xml.match(/<body>([\s\S]*?)<\/body>/)?.[1]
  check(body)
  const texts: string[] = []
  const tags: string[] = []
  const residue = body
    .replace(/<div[^<>]*>\s*<img\s[^<>]*\/>\s*<\/div>/g, '')
    .replace(/<\/?[ib]>/g, '')
    .replace(/<(p|h[123])(?:\s[^<>]*)?>([^<>]+)<\/\1>/g, (_, tag: string, raw: string) => {
      const text = raw.replaceAll('&lt;...&gt;', '…').replace(/\s+/g, ' ').trim()
      check(text && !text.includes('&'))
      tags.push(tag)
      texts.push(text)
      return ''
    })
  check(!residue.trim())
  const shape = tags.join(' ')
  check(typeof layout === 'string' ? shape === layout : layout.test(shape))
  return texts
}

// Repair only attested splits in this edition, keeping its spelling and stress marks.
function joinHymnWords(n: string, text: string) {
  switch (n) {
    case '04':
      return text.replace('Бого избран ней', 'Богоизбранней')
    case '08':
      return text.replace('О трока', 'Отрока')
    case '09':
      return text.replace('А гнца А гнице', 'Агнца Агнице').replace('по следова́ше', 'последова́ше')
    case '10':
      return text.replace('пре греше́ний', 'прегреше́ний')
    case '12':
      return text.replace('со твори́вый', 'сотвори́вый')
    case '13':
      return text.replace('И же прему́дры', 'Иже прему́дры').replace('Чело веко лю́бче', 'Человеколю́бче')
    default:
      return text
  }
}

function readDecade(page: (name: string) => string, n: string) {
  const name = `Desiatok${n}`
  const xml = page(name)
  check(xml.includes(`src="../Images/icon${n}.jpg"`))
  const layout: Record<string, string> = {
    '04': 'h2 p h3 p p p',
    '07': 'h2 p p p',
    '08': 'h2 p p p',
    '09': 'h2 p h3 p p p p',
    '13': 'h2 p p h3 p p p',
    '15': 'h2 p h3 p p p',
  }
  const [heading, intention, ...rest] = blocks(xml, layout[n] ?? 'h2 p h3 p p')
  const prefix = `${Number(n)}. `
  check(heading.startsWith(prefix) && heading.length > prefix.length)
  const request = rest.pop()
  check(request)
  const petition = n === '09' ? request.replace('Богоро́ дице', 'Богоро́дице') : request
  const story = n === '15' ? '' : blocks(page(`${name}details`), /^p( p)*$/).join('\n\n')
  // In 13 a psalm reference precedes the heading and the actual verses follow the hymn.
  const reminder = n === '13' ? `${intention} ${rest.shift()}` : intention
  const hymn = joinHymnWords(n, rest.splice(n === '13' ? -2 : -1).join('\n\n'))
  const hymnTitle = n === '07' ? 'Чтение' : n === '08' ? 'Молитва' : rest[0]
  return { title: heading.slice(prefix.length), intention: reminder, hymnTitle, hymn, petition, story }
}

// Check the main JPEG frame before decoding. EXIF thumbnails may have their own frames.
async function image(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  check(view.getUint16(0) === 0xffd8 && view.getUint16(bytes.length - 2) === 0xffd9)
  let pos = 2
  while (pos + 9 < bytes.length) {
    const marker = view.getUint16(pos)
    const length = view.getUint16(pos + 2)
    check(length >= 2 && pos + length + 2 <= bytes.length)
    if (marker === 0xffc0 || marker === 0xffc2) {
      const height = view.getUint16(pos + 5)
      const width = view.getUint16(pos + 7)
      check(width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 10_000_000)
      const blob = new Blob([bytes.slice()], { type: 'image/jpeg' })
      const decoded = await createImageBitmap(blob)
      decoded.close()
      return blob
    }
    check((marker >= 0xffe0 && marker <= 0xffef) || marker === 0xffdb || marker === 0xfffe)
    pos += length + 2
  }
  throw new Error(errorMessage)
}

export async function importBook(file: File): Promise<LocalBook> {
  if (file.size > 32 * mib) throw new Error('Для импорта нужна книга в формате EPUB размером до 32 МБ.')
  try {
    const files = extract(new Uint8Array(await file.arrayBuffer()))
    const decoder = new TextDecoder('utf-8', { fatal: true })
    check(decoder.decode(files.mimetype) === 'application/epub+zip')
    const page = (name: string) => decoder.decode(files[chapter(name)])
    const [, hail] = blocks(page('Description'), 'h1 p p p p p p p')
    const [, , father, doors] = blocks(page('OtcheNash'), 'h2 p p p')
    const spiritual = blocks(page('MolitvaZaDuhOtca'), 'h2 p p p').slice(1).join('\n\n')
    const closing = blocks(page('Molitva'), 'h2 p p p')
      .slice(1)
      .join('\n\n')
      .replace('Воз величе́нная', 'Возвеличе́нная')
    const decades = numbers.map((n) => readDecade(page, n))
    const images: Blob[] = []
    for (const n of numbers) images.push(await image(files[icon(n)]))
    return { images, common: { father, doors, hail, spiritual, closing }, decades }
  } catch {
    throw new Error(errorMessage)
  }
}
