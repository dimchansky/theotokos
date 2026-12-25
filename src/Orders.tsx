import { ChevronRight } from 'lucide-react'
import {
  bookPlans,
  common,
  decadeName,
  decades,
  isBook,
  label,
  names,
  openingNotice,
  psalm,
  sources,
  reader as t,
  worthy,
} from './content'
import type { Item, Plan } from './engine'
import { Prayer } from './Prayer'

export function details(
  item: Item,
  decade: number,
): { title: string; text: string; beforeNote?: string; note?: string } {
  const d = decades[decade]
  if (typeof item === 'object') return item
  return {
    title: item === 'hymn' ? d.hymnTitle : item === 'petition' ? t.petition : names[item],
    text:
      item === 'worthy'
        ? worthy
        : item === 'psalm'
          ? psalm
          : item === 'hymn' || item === 'petition'
            ? d[item]
            : common[item],
    beforeNote: item === 'hymn' ? d.source : undefined,
  }
}
export function BookChoice({ preview }: { preview: (plan: Plan) => void }) {
  return (
    <div className="book-choice">
      <h3>{t.selectBlock}</h3>
      {bookPlans.map((plan, i) => (
        <button type="button" className="option" onClick={() => preview(plan)} key={plan.id}>
          <span>
            {plan.name}
            <small>{i === 0 ? t.blocks : t.hymnBlock}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}
function Texts({ items, decade = 0 }: { items: Item[]; decade?: number }) {
  return (
    <div className="sample">
      {items.map((item, i) => {
        const prayer = details(item, decade)
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: One ordered preview may contain duplicate steps.
          <details key={i}>
            <summary>
              {prayer.title}
              {item === 'hail' ? ' × 10' : ''}
            </summary>
            {'beforeNote' in prayer && prayer.beforeNote && <p>{prayer.beforeNote}</p>}
            <Prayer text={prayer.text} />
          </details>
        )
      })}
    </div>
  )
}
export function OrderPreview({ plan }: { plan: Plan }) {
  const source = sources[plan.id]
  return (
    <div className="order">
      <h3>{plan.name}</h3>
      {isBook(plan) ? (
        <p>{t.bookHint}</p>
      ) : (
        source && (
          <>
            <p>{source[0]}</p>
            <a href={source[1]} target="_blank" rel="noreferrer">
              {t.orderSource}
            </a>
            <p>{t.edition}</p>
          </>
        )
      )}
      <h3>{t.starting}</h3>
      {isBook(plan) && <p>{openingNotice}</p>}
      {plan.before.length ? <Texts items={plan.before} /> : <p>{t.noneBefore}</p>}
      <h3>{t.each}</h3>
      <ol>
        {plan.each.map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: The same prayer can be repeated.
          <li key={i}>{label(item)}</li>
        ))}
      </ol>
      {Object.entries(plan.exceptions).map(([num, items]) => (
        <p key={num}>
          {decadeName(Number(num))} · {items.map(label).join(' → ')}
        </p>
      ))}
      <details>
        <summary>{t.readTexts}</summary>
        {decades.map((d, i) => (
          <details key={d.title}>
            <summary>
              {i + 1}. {d.title}
            </summary>
            <p className="intention">{d.intention}</p>
            <Texts items={plan.exceptions[i] ?? plan.each} decade={i} />
          </details>
        ))}
      </details>
      <h3>{t.ending}</h3>
      {plan.after.length ? <Texts items={plan.after} decade={14} /> : <p>{t.noneAfter}</p>}
    </div>
  )
}
