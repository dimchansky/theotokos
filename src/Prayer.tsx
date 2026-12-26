import { type CSSProperties, type PointerEvent, useRef, useState } from 'react'
import { reader } from './content'

export function Cross() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 18 26"
      width="17"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="square"
    >
      <path d="M9 1v24M5.2 4h7.6M1.6 9h14.8M4.5 16.3l9 4.7" />
    </svg>
  )
}
export function Divider() {
  return (
    <div className="divider">
      <Cross />
    </div>
  )
}

// Some iOS font fallbacks advance the combining acute. Anchor the visible mark
// to the base letter, preserving the original string for speech and selection.
export function Prayer({ text }: { text: string }) {
  return (
    <p className="verse">
      <span className="speech">{text}</span>
      <span className="written" aria-hidden="true">
        {Array.from(text.matchAll(/\s+|\S+/gu), ({ 0: word, index }) => {
          if (!word.includes('\u0301')) return word
          const pieces = []
          let start = 0
          for (const match of word.matchAll(/([а-яёА-ЯЁ])\u0301/gu)) {
            const letter = match[1]
            pieces.push(
              word.slice(start, match.index),
              <span
                className={letter === letter.toUpperCase() ? 'stress capital' : 'stress'}
                key={match.index}
              >
                {letter}
                <span className="mark">{'\u0301'}</span>
              </span>,
            )
            start = match.index + 2
          }
          return (
            <span key={index} className="word">
              {pieces}
              {word.slice(start)}
            </span>
          )
        })}
      </span>
    </p>
  )
}

type Gesture = { id: number; x: number; y: number; distance: number }
export function Strand({
  vertical,
  bead,
  move,
  tap,
}: {
  vertical: boolean
  bead: number
  move: (by: number) => void
  tap: (by: number, event: PointerEvent) => void
}) {
  const gesture = useRef<Gesture | null>(null)
  const [pull, setPull] = useState(0)
  const cancel = () => {
    gesture.current = null
    setPull(0)
  }
  const diff = (e: PointerEvent, g: Gesture) =>
    vertical ? [e.clientY - g.y, g.x - e.clientX] : [g.x - e.clientX, g.y - e.clientY]
  const path = vertical ? 'M50 -5V105' : 'M-5 29 Q50 85 105 29'
  function place(x: number): CSSProperties {
    return vertical
      ? { left: '50%', top: `${100 - x}%` }
      : { left: `${x}%`, top: `${57 - 112 * ((x - 50) / 110) ** 2}%` }
  }
  return (
    <button
      type="button"
      className={`strand${vertical ? ' vertical' : ''}${pull ? ' held' : ''}`}
      aria-label={reader.strand(bead)}
      aria-describedby="strand-hint"
      onPointerDown={(e) => {
        if (gesture.current) {
          cancel()
          return
        }
        if (!e.isPrimary || e.button !== 0) return
        gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const g = gesture.current
        if (!g || e.pointerId !== g.id) return
        const [d, normal] = diff(e, g)
        g.distance = Math.max(g.distance, Math.abs(d), Math.abs(normal))
        if (Math.abs(normal) > Math.max(14, Math.abs(d))) {
          cancel()
          return
        }
        setPull(Math.max(-1, Math.min(1, d / 36)))
      }}
      onPointerUp={(e) => {
        const g = gesture.current
        if (!g || e.pointerId !== g.id) return
        const [d, normal] = diff(e, g)
        cancel()
        if (Math.abs(d) >= 21 && Math.abs(d) > Math.abs(normal)) move(Math.sign(d))
        else if (Math.max(g.distance, Math.abs(d), Math.abs(normal)) <= 7) {
          const box = e.currentTarget.getBoundingClientRect()
          const left = g.x < Math.floor(box.left + box.width / 2)
          tap(!vertical && left ? -1 : 1, e)
        }
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onClick={(e) => {
        if (e.detail === 0) move(1)
      }}
    >
      <span className="speech" id="strand-hint">
        {vertical ? reader.touchDown : reader.touchAcross}
      </span>
      <svg
        className="cord"
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
      >
        <path d={path} stroke="#553520" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path
          d={path}
          stroke="#c29050"
          strokeWidth="1.7"
          strokeDasharray="1.2 1.7"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
        const offset = Math.min(1, Math.max(0, bead + pull - n))
        return (
          <span
            key={n}
            aria-hidden="true"
            className={`bead ${n === bead ? 'active' : n < bead ? 'passed' : ''}`}
            style={
              {
                ...place(23 + (n - 1) * 7.04 - offset * 10.15),
                '--tilt': `${((n * 33) % 81) - 42}deg`,
              } as CSSProperties
            }
          />
        )
      })}
      {[5, 95].map((x) => (
        <span key={x} className="boundary" aria-hidden="true" style={place(x)}>
          <Cross />
        </span>
      ))}
    </button>
  )
}
