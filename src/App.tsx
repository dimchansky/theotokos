import {
  ALargeSmall,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Menu,
  Minimize2,
  Settings2,
  X,
} from 'lucide-react'
import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import './panels.css'
import {
  decadeName,
  decades,
  five,
  fiveIntroduction,
  fiveName,
  introduction,
  isBook,
  parts,
  presets,
  ruleName,
  screens,
  sectionName,
  sources,
  reader as t,
} from './content'
import { updates } from './content/offline.ru'
import { Editor } from './Editor'
import { advance, type Plan, sequence } from './engine'
import { BookChoice, details, OrderPreview, OtherChoices, samePlan } from './Orders'
import { Ornament } from './Ornament'
import { Cross, Prayer } from './Prayer'
import { Reader } from './Reader'
import { Help, Settings } from './Settings'
import { observe, restore, type State, save } from './storage'
import { Transfer } from './Transfer'
import { useOffline } from './useOffline'

type Screen = keyof typeof screens
const image = (i: number) => `${import.meta.env.BASE_URL}icons/${String(i + 1).padStart(2, '0')}.jpg`
function newPlanId() {
  // Local identifiers also work on WebViews predating crypto.randomUUID.
  return Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
}
export default function App() {
  const [s, setState] = useState(restore)
  const [warning, warn] = useState('')
  const [inspect, setInspect] = useState(0)
  const [stack, navigate] = useState<Screen[]>([])
  const [candidate, select] = useState<Plan>(s.active)
  const [draft, setDraft] = useState<Plan>(s.active)
  const [scene, setScene] = useState(0)

  const dialog = useRef<HTMLDialogElement>(null)
  const { status, canReload } = useOffline(!!warning)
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
  function change(patch: Partial<State>, mode: 'reading' | 'persist' = 'persist') {
    const current = { ...s, ...patch }
    const ok = save(current)
    warn(ok ? '' : screen === 'edit' ? t.errPlan : t.errState)
    // Never dismiss the draft or replace saved settings on a failed write.
    // Reading can continue in memory even if this device denies storage.
    if (ok || mode === 'reading') setState(current)
    return ok
  }
  useEffect(
    () =>
      observe((current) => {
        // A numeric position from another rule or sequence cannot be used here.
        // Keep an editor draft open, but drop stale inspection targets atomically.
        navigate((panels) => (panels.includes('inspect') ? [] : panels))
        setInspect(0)
        setState(current)
      }),
    [],
  )
  useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    if (screen) {
      if (!node.open) node.showModal()
      node.scrollTop = 0
      node.querySelector<HTMLElement>('.sheet')?.focus({ preventScroll: true })
    } else node.close()
  }, [screen])
  useLayoutEffect(() => {
    if (warning) dialog.current?.querySelector<HTMLElement>('.save-error')?.focus()
  }, [warning])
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
  const home = !isFive && !s.chosen
  const list = isFive ? five : steps
  const index = isFive ? s.fiveIndex : s.index
  const done = index >= list.length
  const step = steps[Math.min(s.index, steps.length - 1)]
  const part = five[Math.min(s.fiveIndex, five.length - 1)]
  const decade = step.decade
  const d = decades[decade]
  const prayer = isFive ? part : details(step.item, decade)
  const bead = !isFive && !done ? step.bead : undefined
  const large = !home && !isFive && !done && s.icon
  const rail = Boolean(bead && !large && s.vertical)
  const hidden = !isFive && typeof step.item === 'string' && s.hidden.includes(step.item)
  const heading = isFive ? fiveName : ruleName
  const ruleLocation =
    step.section === 'before' ? t.start : step.section === 'after' ? t.end : decadeName(step.decade)
  const location = done ? heading : isFive ? sectionName(part.part) : ruleLocation
  const counter = bead ? t.counter(bead) : prayer.title
  const reading = decades[scene]
  const scroll = () => {
    window.scrollTo(0, 0)
  }
  const mark = isFive ? s.fiveBookmark : s.bookmark
  const updated = presets.find((p) => p.id === s.active.id)
  const active = s.chosen ? s.active : undefined
  const hasChange = active && updated && !samePlan(updated, active)
  const isCurrent = active && samePlan(active, candidate)
  const previous = active && ![...presets, ...s.plans].some((p) => samePlan(active, p))
  const ruleDone = s.index >= steps.length
  const resume = isCurrent && !ruleDone
  function continueRule() {
    // Another tab may have switched to the Five Prayers while this order was open.
    if (isFive) change({ isFive: false }, 'reading')
    close()
  }
  const target = steps[Math.min(inspect, steps.length - 1)]
  const inspected = isFive
    ? five[Math.min(inspect, five.length - 1)]
    : details(target.item, target.decade)
  function go(next: number, bookmark = mark) {
    const keep = next === bookmark ? undefined : bookmark
    change(isFive ? { fiveIndex: next, fiveBookmark: keep } : { index: next, bookmark: keep }, 'reading')
    close()
    if (!bead || !steps[next]?.bead || steps[next].decade !== decade) scroll()
  }
  function peek(i: number) {
    if (i === index) return close()
    setInspect(i)
    open('inspect')
  }
  function move(by: number) {
    go(advance(index, by, list.length))
  }
  function start(plan: Plan) {
    if (
      s.chosen &&
      ((s.index > 0 && s.index < steps.length) || s.bookmark !== undefined) &&
      !window.confirm(t.confirmPlan)
    )
      return
    change({ isFive: false, active: plan, chosen: true, index: 0, bookmark: undefined }, 'reading')
    close()
    scroll()
  }
  function restart() {
    if (!isFive) {
      if (hasChange && updated) preview(updated)
      else start(s.active)
    } else if ((done && s.fiveBookmark === undefined) || window.confirm(t.confirmReset)) {
      change({ fiveIndex: 0, fiveBookmark: undefined }, 'reading')
      close()
      scroll()
    }
  }
  function toggleIcon() {
    change({ icon: !large }, 'reading')
    scroll()
  }
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (screen || home || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'PageDown' || e.key === 'PageUp') {
        const panel = document.querySelector('main .controls')
        if (!panel || getComputedStyle(panel).position !== 'sticky') return
        // Native paging includes the lines hidden by the pinned controls.
        // Leave one line of overlap even at the largest reading size.
        const line = parseFloat(
          getComputedStyle(document.querySelector('main .verse') ?? panel).lineHeight,
        )
        const distance = panel.getBoundingClientRect().top - (line || 32)
        if (distance <= 0) return
        e.preventDefault()
        window.scrollBy(0, e.key === 'PageDown' ? distance : -distance)
      } else if (!e.repeat && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault()
        move(e.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function switchRule() {
    change({ isFive: !isFive }, 'reading')
    close()
    scroll()
  }
  function preview(plan: Plan) {
    select(plan)
    open('preview')
  }
  function edit(plan: Plan) {
    setDraft(plan)
    open('edit')
  }
  function copy(plan: Plan) {
    const names = new Set(s.plans.map((p) => p.name.trim()))
    let name = t.personalName
    for (let n = 2; names.has(name); n++) name = `${t.personalName} ${n}`
    edit({ ...plan, id: newPlanId(), name })
  }
  const progress = isFive ? t.progress(Math.min(index + 1, list.length), list.length) : location
  const next =
    index + 1 === list.length
      ? t.finish
      : isFive
        ? five[index + 1]?.title
        : steps[index + 1]
          ? details(steps[index + 1].item, steps[index + 1].decade).title
          : ''
  const about = (
    <button className="option" type="button" onClick={() => open(isFive ? 'aboutFive' : 'about')}>
      <span>{isFive ? screens.aboutFive : screens.about}</span>
      <ChevronRight />
    </button>
  )
  const returnButton =
    mark !== undefined ? (
      <button type="button" className="link" onClick={() => go(mark)}>
        {t.returnPlace}
      </button>
    ) : null
  const menu = (
    <>
      <h3>{heading}</h3>
      {about}
      {!home && (
        <>
          <button type="button" className="primary" onClick={close}>
            {done ? t.toFinish : `${index ? t.resume : t.read} · ${progress}`}
          </button>
          <button type="button" className="option" onClick={() => open('contents')}>
            {isFive ? t.prayers : screens.contents}
            <ChevronRight />
          </button>
          {returnButton}
        </>
      )}
      {!isFive && (
        <button type="button" className="option" onClick={() => open('plans')}>
          <span>
            {s.chosen ? t.changeOrder : t.pickOrder}
            {s.chosen && <small>{s.active.name}</small>}
          </span>
          <ChevronRight />
        </button>
      )}
      {hasChange && !isFive && <p>{t.oldOrder}</p>}
      {!home && (index > 0 || (!isFive && hasChange)) && (
        <button type="button" className="option" onClick={restart}>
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
              ? s.chosen
                ? s.active.name
                : t.firstChoice
              : s.fiveIndex === five.length
                ? t.finished
                : s.fiveIndex
                  ? t.resumeAt(s.fiveIndex + 1)
                  : t.sorrows}
          </small>
          {isFive && s.chosen && (
            <small>
              {ruleDone
                ? t.finished
                : `${ruleLocation} · ${step.bead ? t.counter(step.bead) : details(step.item, step.decade).title}`}
            </small>
          )}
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
      <button type="button" className="option" onClick={() => open('transfer')}>
        {screens.transfer}
        <ChevronRight />
      </button>
      <p className="status" role="status">
        {status}
      </p>
      {canReload && (
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          {updates.reload}
        </button>
      )}
    </>
  )
  const previewSource = sources[candidate.id]
  const planView = (
    <>
      <OrderPreview plan={candidate}>
        <button
          type="button"
          className="primary"
          onClick={() => (resume ? continueRule() : start(candidate))}
        >
          {resume ? t.resume : t.begin}
        </button>
        {resume && (s.index > 0 || s.bookmark !== undefined) && (
          <button type="button" className="link" onClick={() => start(candidate)}>
            {t.reset}
          </button>
        )}
      </OrderPreview>
      {hasChange && candidate.id === s.active.id && (
        <button type="button" className="option" onClick={() => start(s.active)}>
          {t.keepOrder}
        </button>
      )}
      <button type="button" className="option" onClick={() => copy(candidate)}>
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
                if (change({ plans: s.plans.filter((p) => p.id !== candidate.id) })) back()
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
          <Menu size={25} />
        </button>
        {home ? (
          <span className="heading">{t.bookOptions}</span>
        ) : (
          <button
            type="button"
            className="place"
            aria-label={`${isFive ? t.prayers : screens.contents} · ${location}`}
            onClick={() => open('contents')}
          >
            {location}
            <ChevronDown size={15} />
          </button>
        )}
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
      {warning && !screen && <p role="alert">{warning}</p>}
      <div className="speech" role="status" aria-atomic="true">
        {!home && (
          <>
            {location} · {done ? t.lastPage : counter}
          </>
        )}
      </div>
      {home ? (
        <main className="home">
          <Ornament art="introduction" />
          <h1>{ruleName}</h1>
          <button type="button" className="link" onClick={() => open('about')}>
            {screens.about}
          </button>
          <BookChoice home preview={preview} />
          <button type="button" className="option" onClick={() => open('others')}>
            {screens.others}
            <ChevronRight />
          </button>
          <button type="button" className="option" onClick={switchRule}>
            {fiveName}
            <ChevronRight />
          </button>
        </main>
      ) : done ? (
        <main className="finish">
          <CircleCheck size={44} />
          <h1>{mark !== undefined ? t.lastPage : isFive ? t.fiveDone : t.done}</h1>
          <p>{isFive ? fiveName : s.active.name}</p>
          {returnButton}
          <button type="button" className="primary" onClick={restart}>
            {t.reset}
          </button>
          <button type="button" className="link" onClick={() => move(-1)}>
            {t.last}
          </button>
        </main>
      ) : (
        <Reader
          isFive={isFive}
          index={index}
          bead={bead}
          large={large}
          rail={rail}
          hidden={hidden}
          d={d}
          image={image(decade)}
          prayer={prayer}
          progress={progress}
          next={next}
          last={index + 1 === list.length}
          toggleIcon={toggleIcon}
          story={() => {
            setScene(decade)
            open('story')
          }}
          move={move}
        />
      )}
      <dialog
        ref={dialog}
        aria-labelledby="dialog-title"
        onCancel={(e) => {
          e.preventDefault()
          back()
        }}
      >
        <div className="sheethead">
          {stack.length > 1 ? (
            <button type="button" aria-label={t.back} onClick={back}>
              <ChevronLeft />
            </button>
          ) : (
            <Cross />
          )}
          <h2 id="dialog-title">
            {screen === 'contents' && isFive ? t.prayers : screen ? screens[screen] : ''}
          </h2>
          <button type="button" aria-label={t.close} onClick={close}>
            <X size={21} />
          </button>
        </div>
        {/* The story has no controls to return keyboard focus to the scrollable text. */}
        <section
          key={screen}
          className="sheet"
          tabIndex={screen === 'story' ? 0 : -1}
          aria-labelledby="dialog-title"
          onFocus={({ target, currentTarget }) => {
            // Firefox can leave the entire icon outside the visible part of a focused button.
            if (target !== currentTarget && target.matches(':focus-visible')) {
              target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }
          }}
        >
          {screen === 'menu' && menu}
          {screen === 'settings' && <Settings state={s} change={change} help={() => open('help')} />}
          {screen === 'help' && <Help status={status} about={() => open('about')} />}
          {screen === 'transfer' && <Transfer state={s} change={change} />}
          {(screen === 'about' || screen === 'aboutFive') && (
            <article className="preface">
              <Ornament art={screen === 'about' ? 'introduction' : 'five'} />
              <p>{t.aboutSource}</p>
              {(screen === 'about' ? introduction : fiveIntroduction).map((p) => (
                <Prayer key={p} text={p} />
              ))}
              <button type="button" className="primary" onClick={back}>
                {t.back}
              </button>
            </article>
          )}
          {(screen === 'plans' || screen === 'others') && (
            <>
              {(s.chosen || screen === 'others') && (
                <p className="order-guide">{s.chosen ? t.orderHelp : t.choose}</p>
              )}
              {screen === 'plans' && (
                <>
                  {previous && (
                    <div className="prior-order">
                      <b>{t.earlier}</b>
                      <span>{s.active.name}</span>
                      <button type="button" className="link" onClick={continueRule}>
                        {ruleDone ? t.toFinish : t.resume}
                      </button>
                    </div>
                  )}
                  <h3>{t.bookOptions}</h3>
                  <BookChoice active={active} preview={preview} />
                  <h3>{screens.others}</h3>
                </>
              )}
              <OtherChoices active={active} preview={preview} plans={s.plans} />
              {s.chosen && (
                <button type="button" className="link" onClick={() => copy(s.active)}>
                  {t.create}
                </button>
              )}
            </>
          )}
          {screen === 'preview' && planView}
          {screen === 'edit' && (
            <Editor
              base={draft}
              plans={s.plans}
              onSave={(plan) => {
                if (!change({ plans: [...s.plans.filter((p) => p.id !== plan.id), plan] })) return
                select(plan)
                navigate(['menu', 'plans', 'preview'])
              }}
            />
          )}
          {screen === 'contents' && (
            <>
              <div className="reading-place">
                <div>
                  <Bookmark size={18} />
                  {done ? t.lastPage : t.currentStep}
                </div>
                {!done && (
                  <strong>
                    {location} · {bead ? prayer.title : counter}
                    {bead && <span className="current-bead">{counter}</span>}
                  </strong>
                )}
                {!isFive && (
                  <div className="change-order">
                    <span>
                      {isBook(s.active) ? t.afterTen : t.currentOrder}
                      <b>{s.active.name}</b>
                    </span>
                    <button type="button" onClick={() => open('plans')}>
                      {t.changeOrder}
                      <ChevronRight size={17} />
                    </button>
                  </div>
                )}
              </div>
              {isFive ? (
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
                            onClick={() => peek(j)}
                          >
                            {j + 1}. {entry.title}
                            {index === j ? <Bookmark /> : <ChevronRight />}
                          </button>
                        ),
                    )}
                  </details>
                ))
              ) : (
                <>
                  {s.active.before.length > 0 && <h3>{t.start}</h3>}
                  {steps.map(
                    (entry, j) =>
                      entry.section === 'before' && (
                        <button
                          type="button"
                          className="option"
                          key={entry.position}
                          aria-current={index === j ? 'step' : undefined}
                          onClick={() => peek(j)}
                        >
                          {details(entry.item, entry.decade).title}
                          {index === j ? <Bookmark /> : <ChevronRight />}
                        </button>
                      ),
                  )}
                  <h3>{t.decades}</h3>
                  {decades.map((entry, i) => (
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
                              onClick={() =>
                                item.bead && index >= j && index < j + 10 ? close() : peek(j)
                              }
                            >
                              {details(item.item, item.decade).title}
                              {item.bead ? ' × 10' : ''}
                              {j === index || (item.bead && index > j && index < j + 10) ? (
                                <Bookmark />
                              ) : (
                                <ChevronRight />
                              )}
                            </button>
                          ),
                      )}
                    </details>
                  ))}
                  {s.active.after.length > 0 && <h3>{t.end}</h3>}
                  {steps.map(
                    (entry, j) =>
                      entry.section === 'after' && (
                        <button
                          type="button"
                          className="option"
                          key={entry.position}
                          aria-current={index === j ? 'step' : undefined}
                          onClick={() => peek(j)}
                        >
                          {details(entry.item, entry.decade).title}
                          {index === j ? <Bookmark /> : <ChevronRight />}
                        </button>
                      ),
                  )}
                </>
              )}
            </>
          )}
          {screen === 'inspect' && (
            <div className="inspect">
              <p>{t.previewOnly}</p>
              {isFive ? (
                <p>{sectionName(five[Math.min(inspect, five.length - 1)].part)}</p>
              ) : (
                <>
                  <p>
                    {target.section === 'each'
                      ? decadeName(target.decade)
                      : target.section === 'before'
                        ? t.start
                        : t.end}
                  </p>
                  <img className="full" src={image(target.decade)} alt={decades[target.decade].title} />
                  <p>{decades[target.decade].title}</p>
                </>
              )}
              <h3>{inspected.title}</h3>
              {'beforeNote' in inspected && inspected.beforeNote && <p>{inspected.beforeNote}</p>}
              <Prayer text={inspected.text} />
              {'note' in inspected && inspected.note && <p>{inspected.note}</p>}
              <button type="button" className="primary" onClick={() => go(inspect, mark ?? index)}>
                {t.goHere}
              </button>
            </div>
          )}
          {screen === 'story' && (
            <>
              <img className="full" src={image(scene)} alt={reading.title} />
              <h3>{reading.title}</h3>
              <p className="intention">{reading.intention}</p>
              {reading.story && <p className="story">{reading.story}</p>}
            </>
          )}
          {warning && (
            <p role="alert" tabIndex={-1} className="save-error">
              {warning}
            </p>
          )}
        </section>
      </dialog>
    </div>
  )
}
