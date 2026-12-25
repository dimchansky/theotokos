import { BookOpen, Check, ChevronRight, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { importBook, type LocalBook } from './book'
import { names, preferences as t } from './content'
import { Prayer } from './Prayer'
import { books, type State, type Update } from './storage'

export function Settings({
  state,
  change,
  book,
  apply,
  help,
}: {
  state: State
  change: Update
  book?: LocalBook
  apply: (b?: LocalBook) => void
  help: () => void
}) {
  const [message, tell] = useState('')
  const [busy, work] = useState(false)
  async function read(file?: File) {
    work(true)
    tell('')
    try {
      if (file) {
        const data = await importBook(file)
        await books.put(data)
        apply(data)
        tell(t.bookImported)
      } else {
        await books.delete()
        apply()
        tell(t.bookRemoved)
      }
    } catch (err) {
      tell(err instanceof Error && err.name === 'Error' ? err.message : t.bookSaveError)
    } finally {
      work(false)
    }
  }
  return (
    <>
      <div className="row sizes">
        <button
          type="button"
          aria-label={t.decreaseTextSize}
          disabled={state.size <= 80}
          onClick={() => change({ size: state.size - 10 })}
        >
          <Minus />
        </button>
        <span>{t.textSize(state.size)}</span>
        <button
          type="button"
          aria-label={t.increaseTextSize}
          disabled={state.size >= 180}
          onClick={() => change({ size: state.size + 10 })}
        >
          <Plus />
        </button>
      </div>
      <Prayer text={t.textPreview} />
      <h3>{t.appearance}</h3>
      <div className="choices">
        {(
          [
            ['auto', t.systemTheme],
            ['light', t.lightTheme],
            ['dark', t.darkTheme],
            ['pine', t.pineTheme],
          ] as const
        ).map(([theme, title]) => (
          <button
            type="button"
            key={theme}
            aria-pressed={state.theme === theme}
            onClick={() => change({ theme })}
          >
            {title}
          </button>
        ))}
      </div>
      <h3>{t.beads}</h3>
      <div className="choices">
        {[t.beadsBelow, t.beadsRight].map((title, i) => (
          <button
            type="button"
            key={title}
            aria-pressed={state.vertical === !!i}
            onClick={() => change({ vertical: !!i })}
          >
            {title}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="option"
        aria-pressed={state.icon}
        onClick={() => change({ icon: !state.icon })}
      >
        {t.iconDuringRepetitions}
        {state.icon && <Check />}
      </button>
      <h3>{t.fromMemory}</h3>
      <p>{t.fromMemoryHint}</p>
      {(['father', 'doors', 'hail'] as const).map((k) => (
        <label key={k} className="option">
          {names[k]}
          <input
            type="checkbox"
            checked={state.hidden.includes(k)}
            onChange={(e) =>
              change({
                hidden: e.target.checked ? [...state.hidden, k] : state.hidden.filter((x) => x !== k),
              })
            }
          />
        </label>
      ))}
      <h3>
        <BookOpen /> {t.myBook}
      </h3>
      <p>{t.bookHint}</p>
      {book ? (
        <button
          type="button"
          className="option"
          disabled={busy}
          onClick={() => {
            if (window.confirm(t.confirmBookRemoval)) read()
          }}
        >
          {t.disconnectBook}
        </button>
      ) : (
        <label className="file">
          {t.chooseBook}
          <input
            type="file"
            accept=".epub,application/epub+zip"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) read(f)
              e.target.value = ''
            }}
          />
        </label>
      )}
      <p role="status">{busy ? t.checkingBook : message}</p>
      <button className="option" type="button" onClick={help}>
        {t.installAndHelp}
        <ChevronRight />
      </button>
    </>
  )
}
export function Help({ status }: { status: string }) {
  return (
    <>
      <h3>{t.howToRead}</h3>
      <p>{t.gesturesHelp}</p>
      <p>{t.beadsHelp}</p>
      <h3>{t.offline}</h3>
      <p role="status">{status}</p>
      <p>{t.offlineHelp}</p>
      <p>
        <b>{t.androidTitle}</b> {t.androidInstall}
      </p>
      <p>
        <b>{t.iosTitle}</b> {t.iosInstall}
      </p>
      <p>
        <b>{t.desktopTitle}</b> {t.desktopInstall}
      </p>
      <p>{t.localDataHelp}</p>
      <h3>{t.aboutEdition}</h3>
      <p>{t.editionHelp}</p>
      <a href={t.sourcesUrl} target="_blank" rel="noreferrer">
        {t.sourcesAndIcons}
      </a>
      <p>
        <a href="./licenses/index.html" rel="noreferrer" target="_blank">
          {t.licenses}
        </a>
      </p>
    </>
  )
}
