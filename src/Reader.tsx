import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { type MouseEvent, useRef, useState } from 'react'
import { fiveName, screens, reader as t } from './content'
import { Ornament } from './Ornament'
import { Divider, Prayer, Strand } from './Prayer'

type Props = {
  isFive: boolean
  index: number
  bead?: number
  large: boolean
  rail: boolean
  hidden: boolean
  d: { title: string; intention: string }
  image: string
  prayer: { id?: string; title: string; text: string; beforeNote?: string; note?: string }
  progress: string
  next: string
  last: boolean
  toggleIcon: () => void
  story: () => void
  move: (by: number) => void
}

function Scene({
  d,
  image,
  large,
  toggleIcon,
  story,
}: Pick<Props, 'd' | 'image' | 'large' | 'toggleIcon' | 'story'>) {
  const intention = d.intention.match(/(?:Молимся|Просим) .+$/u)?.[0]
  return (
    <section className="scene">
      <div className="icon-space">
        <div className="icon-fit">
          <button
            className="icon"
            type="button"
            aria-label={large ? t.showText : t.iconMode}
            aria-pressed={large}
            onClick={toggleIcon}
          >
            <img key={image} src={image} alt={d.title} />
          </button>
        </div>
      </div>
      {large ? (
        <h1>
          <button type="button" className="memory" onClick={story}>
            {d.title} <ChevronDown size={16} />
          </button>
        </h1>
      ) : (
        <div>
          <h1>{d.title}</h1>
          <button type="button" className="memory" onClick={story}>
            {intention && intention.length <= 60 ? intention : screens.story}
            <ChevronDown size={16} />
          </button>
        </div>
      )}
    </section>
  )
}

function Words({ isFive, bead, prayer, hidden }: Pick<Props, 'isFive' | 'bead' | 'prayer' | 'hidden'>) {
  const [reveal, show] = useState(false)
  return (
    <section className="words">
      {isFive && (
        <>
          <div className="eyebrow">{fiveName}</div>
          {prayer.id === 'image' && <Ornament art="five" alt={prayer.title} />}
          <h1>{prayer.title}</h1>
        </>
      )}
      <Divider />
      {hidden ? (
        <button type="button" className="link" aria-expanded={reveal} onClick={() => show(!reveal)}>
          {prayer.title} <ChevronDown size={16} />
        </button>
      ) : (
        !bead && !isFive && <h2 className="rubric">{prayer.title}</h2>
      )}
      {prayer.beforeNote && <p className="note">{prayer.beforeNote}</p>}
      {(!hidden || reveal) && <Prayer text={prayer.text} />}
      {prayer.note && <p className="note">{prayer.note}</p>}
    </section>
  )
}

export function Reader(props: Props) {
  const { isFive, index, bead, large, rail, hidden, prayer, progress, next, last, move } = props
  // Keep the tap guard here. At either end of the ten the strand unmounts and
  // the next physical tap can hit a different control at the same coordinates.
  const tap = useRef<{ x: number; y: number; at: number; destination: number } | null>(null)
  function repeat(e: MouseEvent) {
    const prev = tap.current
    return (
      prev &&
      prev.destination === index &&
      e.timeStamp - prev.at < 240 &&
      Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 22
    )
  }
  function tapBead(by: number, e: MouseEvent) {
    if (repeat(e)) return
    tap.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, destination: index + by }
    move(by)
  }
  function dragOrKey(by: number) {
    tap.current = null
    move(by)
  }
  const strand = bead && <Strand vertical={rail} bead={bead} move={dragOrKey} tap={tapBead} />
  const layout = isFive ? 'five' : large ? 'normal large' : rail ? 'normal rail' : 'normal'
  return (
    <main
      className={bead ? `${layout} counting` : layout}
      onClickCapture={(e) => {
        if (e.detail && repeat(e)) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
    >
      {!isFive && (
        <Scene
          d={props.d}
          image={props.image}
          large={large}
          toggleIcon={props.toggleIcon}
          story={props.story}
        />
      )}
      {rail && <div className="strand-area">{strand}</div>}
      <div className="reading">
        {!(large && bead) && (
          <Words
            key={bead ? 'hail' : index}
            isFive={isFive}
            bead={bead}
            prayer={prayer}
            hidden={hidden}
          />
        )}
        <div className="controls">
          {!rail && strand}
          <footer>
            <button
              type="button"
              className="arrow"
              aria-label={t.back}
              disabled={index === 0}
              onClick={(e) => (bead && e.detail ? tapBead(-1, e) : dragOrKey(-1))}
            >
              <ChevronLeft />
            </button>
            {bead ? (
              <>
                <span className="counter">
                  {t.prayer} <b>{bead}</b> {t.ofTen}
                </span>
                <button
                  type="button"
                  className="arrow"
                  aria-label={t.next}
                  onClick={(e) => (e.detail ? tapBead(1, e) : dragOrKey(1))}
                >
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
                {last ? t.finish : isFive ? `${progress} · ${t.next}` : `${t.next} · ${next}`}
                <ChevronRight size={18} />
              </button>
            )}
          </footer>
        </div>
      </div>
    </main>
  )
}
