import { useId } from 'react'
import './ornament.css'

export function Ornament({ art, alt = '' }: { art: 'introduction' | 'five'; alt?: string }) {
  const id = useId()
  return (
    <>
      <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
        <filter id={id} colorInterpolationFilters="sRGB">
          {/* Use the inverse luminance of the print as opacity, keeping the fine strokes. */}
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0
                    0 0 0 0 0
                    0 0 0 0 0
                    -0.2126 -0.7152 -0.0722 1 0"
            result="print"
          />
          <feFlood floodColor="var(--accent)" />
          <feComposite operator="in" in2="print" />
        </filter>
      </svg>
      <img
        className="ornament"
        alt={alt}
        src={`${import.meta.env.BASE_URL}icons/${art}.jpg`}
        style={{ filter: `url(#${id})` }}
      />
    </>
  )
}
