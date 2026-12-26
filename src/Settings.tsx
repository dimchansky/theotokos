import { ChevronRight, Minus, Plus } from 'lucide-react'
import { names, preferences as t } from './content'
import { Prayer } from './Prayer'
import type { State, Update } from './storage'

export function Settings({ state, change, help }: { state: State; change: Update; help: () => void }) {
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
      <label className="option">
        {t.iconDuringRepetitions}
        <input
          type="checkbox"
          checked={state.icon}
          onChange={(e) => change({ icon: e.target.checked })}
        />
      </label>
      <p className="icon-hint">{t.iconHint}</p>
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
      <button className="option" type="button" onClick={help}>
        {t.installAndHelp}
        <ChevronRight />
      </button>
    </>
  )
}
export function Help({ status, about }: { status: string; about: () => void }) {
  return (
    <>
      <button type="button" className="option" onClick={about}>
        {t.aboutRule}
        <ChevronRight />
      </button>
      <h3>{t.howToRead}</h3>
      <p>{t.orderHelp}</p>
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
