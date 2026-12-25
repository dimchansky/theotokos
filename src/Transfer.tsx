import { useEffect, useState } from 'react'
import { transfer as t } from './content/transfer.ru'
import { backup, readBackup, type State, type Update } from './storage'

function download(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

// Read-only access for people who connected a personal edition in version 1.
async function previousBook() {
  const { default: Dexie } = await import('dexie')
  if (!(await Dexie.exists('theotokos-reader'))) return
  const db = new Dexie('theotokos-reader')
  db.version(1).stores({ texts: '', pictures: '' })
  try {
    const text = await db.table('texts').get('epub')
    if (!text) return
    const data: ArrayBuffer[] = await db.table('pictures').toArray()
    if (data.length !== 15) throw new Error('Incomplete archive')
    return { text, data }
  } finally {
    db.close()
  }
}
export function Transfer({ state, change }: { state: State; change: Update }) {
  const [message, tell] = useState('')
  const [book, setBook] = useState<Awaited<ReturnType<typeof previousBook>>>()
  useEffect(() => {
    previousBook()
      .then(setBook)
      .catch(() => tell(t.unavailable))
  }, [])
  async function exportPrevious() {
    if (!book) return
    try {
      const { zipSync, strToU8 } = await import('fflate')
      const images = Object.fromEntries(
        book.data.map((img, i) => [`icons/${String(i + 1).padStart(2, '0')}.jpg`, new Uint8Array(img)]),
      )
      const data = zipSync(
        { 'texts.json': strToU8(JSON.stringify(book.text, null, 2)), ...images },
        { level: 0 },
      )
      download(new Blob([new Uint8Array(data)], { type: 'application/zip' }), 'theotokos-edition.zip')
    } catch {
      tell(t.unavailable)
    }
  }
  async function load(file: File) {
    try {
      const next = readBackup(await file.text())
      if (!window.confirm(t.confirm(next.plans.length))) return
      tell(change(next) ? t.saved : t.failed)
    } catch {
      tell(t.invalid)
    }
  }
  return (
    <>
      <p>{t.hint}</p>
      <button
        type="button"
        className="option"
        onClick={() =>
          download(new Blob([backup(state)], { type: 'application/json' }), 'theotokos-settings.json')
        }
      >
        {t.export}
      </button>
      <label className="file">
        {t.import}
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) load(file)
          }}
        />
      </label>
      {book && (
        <>
          <p>{t.previous}</p>
          <button className="option" type="button" onClick={exportPrevious}>
            {t.getPrevious}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </>
  )
}
