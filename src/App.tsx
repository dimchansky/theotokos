import {
  ALargeSmall,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  List,
  Minimize2,
  Settings2,
  X,
} from 'lucide-react'
import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { LocalBook } from './book'
import {
  common,
  decadeName,
  decades,
  five,
  fiveName,
  label,
  names,
  parts,
  presets,
  psalm,
  ruleName,
  screens,
  sectionName,
  sources,
  reader as t,
} from './content'
import { Editor } from './Editor'
import { advance, type Plan, type Step, sequence } from './engine'
import { Cross, Divider, Prayer, Strand } from './Prayer'
import { Help, Settings } from './Settings'
import { books, observe, restore, save, type Update } from './storage'
import { useOffline } from './useOffline'

type Screen = keyof typeof screens
const traditional = { common, decades }
function newPlanId() {
  // Local identifiers also work on WebViews predating crypto.randomUUID.
  return Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
}
function details(step: Step, book: typeof traditional) {
  const d = book.decades[step.decade]
  const item = step.item
  if (typeof item === 'object') return item
  return {
    title: item === 'hymn' ? d.hymnTitle : item === 'petition' ? t.petition : names[item],
    text:
      item === 'psalm' ? psalm : item === 'hymn' || item === 'petition' ? d[item] : book.common[item],
  }
}
function useImages(local?: LocalBook) {
  const [images, setImages] = useState<string[]>([])
  useEffect(() => {
    if (!local) {
      setImages([])
      return
    }
    const urls = local.images.map((image) => URL.createObjectURL(image))
    setImages(urls)
    return () => {
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [local])
  return (i: number) =>
    images[i] ?? `${import.meta.env.BASE_URL}icons/${String(i + 1).padStart(2, '0')}.jpg`
}

export default function App() {
  const [s, setState] = useState(restore)
  const [warning, warn] = useState('')
  const [local, setLocal] = useState<LocalBook>()
  const [stack, navigate] = useState<Screen[]>([])
  const [candidate, select] = useState<Plan>(s.active)
  const [scene, setScene] = useState(0)
  const [reveal, show] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const status = useOffline()
  const image = useImages(local)
  const book = local ?? traditional
  const steps = useMemo(() => sequence(s.active), [s.active])
  const screen = stack[stack.length - 1]
  function open(panel: Screen) {
    navigate([...stack, panel])
  }
  function close() {
    navigate([])
  }
  function back() {
    navigate(stack.slice(0, -1))
  }
  const change: Update = (patch) => {
    const current = { ...s, ...patch }
    setState(current)
    if (!save(current)) warn(t.errState)
  }
  useEffect(() => observe(setState), [])
  useEffect(() => {
    books
      .get()
      .then(setLocal)
      .catch(() => warn(t.errBook))
  }, [])
  useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    if (screen) {
      if (!node.open) node.showModal()
      node.scrollTop = 0
      node.querySelector('h2')?.focus()
    } else node.close()
  }, [screen])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = s.theme
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const syncColor = () => {
      document
        .querySelector('meta[name=theme-color]')
        ?.setAttribute(
          'content',
          getComputedStyle(document.documentElement).getPropertyValue('--page').trim(),
        )
    }
    syncColor()
    if (s.theme === 'auto') {
      system.addEventListener('change', syncColor)
      return () => system.removeEventListener('change', syncColor)
    }
  }, [s.theme])
  const isFive = s.isFive
  const list = isFive ? five : steps
  const index = isFive ? s.fiveIndex : s.index
  const done = index >= list.length
  const step = steps[Math.min(s.index, steps.length - 1)]
  const part = five[Math.min(s.fiveIndex, five.length - 1)]
  const decade = step.decade
  const d = book.decades[decade]
  const prayer = isFive ? part : details(step, book)
  const bead = !isFive && !done ? step.bead : undefined
  const large = bead && s.icon
  const rail = Boolean(bead && !large && s.vertical)
  const hidden = !isFive && typeof step.item === 'string' && s.hidden.includes(step.item)
  const heading = isFive ? fiveName : ruleName
  const location = done
    ? heading
    : isFive
      ? sectionName(part.part)
      : step.section === 'before'
        ? t.start
        : step.section === 'after'
          ? t.end
          : decadeName(decade)
  const counter = bead ? t.counter(bead) : prayer.title
  const reading = book.decades[scene]
  const scroll = () => {
    show(false)
    window.scrollTo(0, 0)
  }
  function go(next: number) {
    change(isFive ? { fiveIndex: next } : { index: next })
    close()
    if (!bead || !steps[next]?.bead || steps[next].decade !== decade) scroll()
  }
  function move(by: number) {
    go(advance(index, by, list.length))
  }
  function start(plan: Plan) {
    if (s.index > 0 && s.index < steps.length && !window.confirm(t.confirmPlan)) return
    change({ isFive: false, active: plan, index: 0 })
    close()
    scroll()
  }
  function toggleIcon() {
    if (bead) {
      change({ icon: !large })
      scroll()
    } else {
      setScene(decade)
      open('image')
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (screen || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        move(e.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function switchRule() {
    change({ isFive: !isFive })
    close()
    scroll()
  }
  function preview(plan: Plan) {
    select(plan)
    open('preview')
  }
  function edit(plan: Plan) {
    select(plan)
    open('edit')
  }
  const progress = isFive ? t.progress(Math.min(index + 1, list.length), list.length) : location
  const next =
    index + 1 === list.length
      ? t.finish
      : isFive
        ? five[index + 1]?.title
        : steps[index + 1]
          ? details(steps[index + 1], book).title
          : ''
  const menu = (
    <>
      <h3>{heading}</h3>
      <button type="button" className="primary" onClick={close}>
        {done ? t.toFinish : `${index ? t.resume : t.read} · ${progress}`}
      </button>
      <button type="button" className="option" onClick={() => open('contents')}>
        {isFive ? screens.preview : t.contents}
        <ChevronRight />
      </button>
      <button type="button" className="option" onClick={() => open('plans')}>
        <span>
          {screens.plans}
          {!isFive && <small>{s.active.name}</small>}
        </span>
        <ChevronRight />
      </button>
      {index > 0 && (
        <button
          type="button"
          className="option"
          onClick={() => {
            if (done || window.confirm(t.confirmReset)) go(0)
          }}
        >
          {t.reset}
          <ChevronRight />
        </button>
      )}
      <h3>{t.otherRule}</h3>
      <button type="button" className="option" onClick={switchRule}>
        <BookOpen />
        <span>
          {isFive ? ruleName : fiveName}
          <small>
            {isFive
              ? s.active.name
              : s.fiveIndex === five.length
                ? t.finished
                : s.fiveIndex
                  ? t.resumeAt(s.fiveIndex + 1)
                  : t.sorrows}
          </small>
        </span>
        <ChevronRight />
      </button>
      <button type="button" className="option" onClick={() => open('settings')}>
        <Settings2 />
        {screens.settings}
        <ChevronRight />
      </button>
      <button type="button" className="option" onClick={() => open('help')}>
        {screens.help}
        <ChevronRight />
      </button>
      <p className="status" role="status">
        {status}
      </p>
    </>
  )
  const previewSource = sources[candidate.id]
  const planView = (
    <>
      <h3>{candidate.name}</h3>
      {previewSource && (
        <a href={previewSource[1]} target="_blank" rel="noreferrer">
          {previewSource[0]}
        </a>
      )}
      {candidate.before.length > 0 && (
        <>
          <h3>{t.before}</h3>
          <p>{candidate.before.map(label).join(' → ')}</p>
        </>
      )}
      <h3>{t.each}</h3>
      <ol>
        {candidate.each.map((item, i) => (
          <li key={String(i) + label(item)}>{label(item)}</li>
        ))}
      </ol>
      {Object.entries(candidate.exceptions).map(([num, items]) => (
        <p key={num}>
          {decadeName(Number(num))} · {items.map(label).join(' → ')}
        </p>
      ))}
      {candidate.after.length > 0 && (
        <>
          <h3>{t.end}</h3>
          <p>{candidate.after.map(label).join(' → ')}</p>
        </>
      )}
      <p>{local ? t.personalEdition : t.edition}</p>
      <button type="button" className="primary" onClick={() => start(candidate)}>
        {t.begin}
      </button>
      <button
        type="button"
        className="option"
        onClick={() => edit({ ...candidate, id: newPlanId(), name: t.personalName })}
      >
        {t.copy}
        <ChevronRight />
      </button>
      {!previewSource && (
        <>
          <button type="button" className="option" onClick={() => edit(candidate)}>
            {t.edit}
            <ChevronRight />
          </button>
          <button
            type="button"
            className="option"
            onClick={() => {
              if (window.confirm(t.confirmDelete)) {
                change({ plans: s.plans.filter((p) => p.id !== candidate.id) })
                back()
              }
            }}
          >
            {t.remove}
          </button>
        </>
      )}
    </>
  )
  return (
    <div className="app" style={{ '--zoom': s.size / 100 } as CSSProperties}>
      <header>
        <button type="button" aria-label={t.menu} onClick={() => open('menu')}>
          <List size={25} />
        </button>
        <button
          type="button"
          className="place"
          aria-label={`${screens.contents} · ${location}`}
          onClick={() => open('contents')}
        >
          {location}
          <ChevronDown size={15} />
        </button>
        {large ? (
          <button type="button" aria-label={t.returnText} onClick={toggleIcon}>
            <Minimize2 />
          </button>
        ) : (
          <button
            type="button"
            className="type"
            aria-label={screens.settings}
            onClick={() => open('settings')}
          >
            <ALargeSmall size={27} />
          </button>
        )}
      </header>
      {warning && <p role="alert">{warning}</p>}
      <div className="speech" role="status" aria-atomic="true">
        {location} · {done ? t.readDone : counter}
      </div>
      {done ? (
        <main className="finish">
          <CircleCheck size={44} />
          <h1>{isFive ? t.fiveDone : t.done}</h1>
          <p>{isFive ? fiveName : s.active.name}</p>
          <button type="button" className="primary" onClick={() => go(0)}>
            {t.reset}
          </button>
          <button type="button" className="link" onClick={() => move(-1)}>
            {t.last}
          </button>
        </main>
      ) : (
        <main className={(large ? 'large ' : rail ? 'rail ' : '') + (isFive ? 'five' : 'normal')}>
          {!isFive && (
            <section className="scene">
              <button
                className="icon"
                type="button"
                aria-label={large ? t.showText : bead ? t.iconMode : t.enlarge}
                onClick={toggleIcon}
              >
                <img src={image(decade)} alt={d.title} />
              </button>
              <div>
                <h1>{d.title}</h1>
                {!large && (
                  <button
                    type="button"
                    className="memory"
                    onClick={() => {
                      setScene(decade)
                      open('story')
                    }}
                  >
                    {local ? decades[decade].intention : d.intention}
                    <ChevronDown size={16} />
                  </button>
                )}
              </div>
            </section>
          )}
          <div className="reading">
            {!large && (
              <section className="words">
                {isFive && (
                  <>
                    <div className="eyebrow">{fiveName}</div>
                    <h1>{part.title}</h1>
                  </>
                )}
                <Divider />
                {hidden ? (
                  <button
                    type="button"
                    className="link"
                    aria-expanded={reveal}
                    onClick={() => show(!reveal)}
                  >
                    {prayer.title} <ChevronDown size={16} />
                  </button>
                ) : (
                  !bead && !isFive && <h2 className="rubric">{prayer.title}</h2>
                )}
                {(!hidden || reveal) && <Prayer text={prayer.text} />}
                {isFive && part.note && <p className="note">{part.note}</p>}
              </section>
            )}
            <div className="controls">
              {bead && <Strand vertical={rail} bead={bead} move={move} />}
              <footer>
                <button
                  type="button"
                  className="arrow"
                  aria-label={t.back}
                  disabled={index === 0}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft />
                </button>
                {bead ? (
                  <>
                    <span className="counter">
                      {t.prayer} <b>{bead}</b> {t.ofTen}
                    </span>
                    <button type="button" className="arrow" aria-label={t.next} onClick={() => move(1)}>
                      <ChevronRight />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    aria-label={`${t.next} · ${next}`}
                    onClick={() => move(1)}
                  >
                    {index + 1 === list.length
                      ? t.finish
                      : isFive
                        ? `${progress} · ${t.next}`
                        : `${t.next} · ${next}`}
                    <ChevronRight size={18} />
                  </button>
                )}
              </footer>
            </div>
          </div>
        </main>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="dialog-title"
        onCancel={(e) => {
          e.preventDefault()
          back()
        }}
      >
        <div className="sheet">
          <div className="sheethead">
            {stack.length > 1 ? (
              <button type="button" aria-label={t.back} onClick={back}>
                <ChevronLeft />
              </button>
            ) : (
              <Cross />
            )}
            <h2 id="dialog-title" tabIndex={-1}>
              {screen ? screens[screen] : ''}
            </h2>
            <button type="button" aria-label={t.close} onClick={close}>
              <X size={21} />
            </button>
          </div>
          {screen === 'menu' && menu}
          {screen === 'settings' && (
            <Settings
              state={s}
              change={change}
              book={local}
              apply={setLocal}
              help={() => open('help')}
            />
          )}
          {screen === 'help' && <Help status={status} />}
          {screen === 'plans' && (
            <>
              <p>{t.choose}</p>
              {[...presets, ...s.plans].map((p) => (
                <button type="button" className="option" key={p.id} onClick={() => preview(p)}>
                  <span>
                    {p.name}
                    <small>{sources[p.id]?.[0] ?? t.personal}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              <button
                type="button"
                className="link"
                onClick={() => edit({ ...s.active, id: newPlanId(), name: t.personalName })}
              >
                {t.create}
              </button>
            </>
          )}
          {screen === 'preview' && planView}
          {screen === 'edit' && (
            <Editor
              base={candidate}
              onSave={(plan) => {
                change({ plans: [...s.plans.filter((p) => p.id !== plan.id), plan] })
                select(plan)
                navigate(['menu', 'plans', 'preview'])
              }}
            />
          )}
          {screen === 'contents' &&
            (isFive ? (
              parts.map((p, i) => (
                <details key={p} open={part.part === i}>
                  <summary>{p}</summary>
                  {five.map(
                    (entry, j) =>
                      entry.part === i && (
                        <button
                          type="button"
                          className="option"
                          key={entry.title}
                          aria-current={index === j ? 'step' : undefined}
                          onClick={() => go(j)}
                        >
                          {j + 1}. {entry.title}
                          <ChevronRight />
                        </button>
                      ),
                  )}
                </details>
              ))
            ) : (
              <>
                <button type="button" className="option" onClick={() => open('plans')}>
                  {s.active.name}
                  <ChevronRight />
                </button>
                {steps.map(
                  (entry, j) =>
                    entry.section === 'before' && (
                      <button
                        type="button"
                        className="option"
                        key={entry.position}
                        onClick={() => go(j)}
                      >
                        {details(entry, book).title}
                        <ChevronRight />
                      </button>
                    ),
                )}
                {book.decades.map((entry, i) => (
                  <details key={entry.title} open={i === decade}>
                    <summary>
                      <img className="thumbnail" src={image(i)} alt="" />
                      <span>
                        {i + 1}. {entry.title}
                      </span>
                    </summary>
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setScene(i)
                        open('story')
                      }}
                    >
                      {screens.story}
                    </button>
                    {steps.map(
                      (item, j) =>
                        item.section === 'each' &&
                        item.decade === i &&
                        (!item.bead || item.bead === 1) && (
                          <button
                            type="button"
                            className="option"
                            key={item.position}
                            aria-current={
                              index === j || (item.bead && index > j && index < j + 10)
                                ? 'step'
                                : undefined
                            }
                            onClick={() => (item.bead && index >= j && index < j + 10 ? close() : go(j))}
                          >
                            {details(item, book).title}
                            {item.bead ? ' × 10' : ''}
                            <ChevronRight />
                          </button>
                        ),
                    )}
                  </details>
                ))}
                {steps.map(
                  (entry, j) =>
                    entry.section === 'after' && (
                      <button
                        type="button"
                        className="option"
                        key={entry.position}
                        onClick={() => go(j)}
                      >
                        {details(entry, book).title}
                        <ChevronRight />
                      </button>
                    ),
                )}
              </>
            ))}
          {(screen === 'story' || screen === 'image') && (
            <>
              <img className="full" src={image(scene)} alt={reading.title} />
              <h3>{reading.title}</h3>
              {screen === 'story' && (
                <>
                  <p className="intention">{reading.intention}</p>
                  <p className="story">{reading.story}</p>
                </>
              )}
            </>
          )}
        </div>
      </dialog>
    </div>
  )
}
