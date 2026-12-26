import { Check, ChevronRight } from 'lucide-react'
import {
  bookPlans,
  common,
  decadeName,
  decades,
  isBook,
  label,
  names,
  openingNotice,
  presets,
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
// Starting a plan stores a snapshot. Editing a personal plan can keep its ID.
export function samePlan(a: Plan, b: Plan) {
  if (a.id !== b.id) return false
  const fields = [
    'id',
    'name',
    'before',
    'each',
    'after',
    'exceptions',
    'title',
    'text',
    ...Object.keys(a.exceptions),
    ...Object.keys(b.exceptions),
  ]
  return JSON.stringify(a, fields) === JSON.stringify(b, fields)
}

type ChoiceProps = { active?: Plan; preview: (plan: Plan) => void }
function Choice({ plan, active, preview }: ChoiceProps & { plan: Plan }) {
  const current = active && samePlan(active, plan)
  const book = isBook(plan)
  const blocks = [t.commonPrayers, t.hymnAndPrayer]
  if (plan.each[1] === 'hymn') blocks.reverse()
  return (
    <button
      type="button"
      className="plan-choice"
      aria-current={current ? 'true' : undefined}
      onClick={() => preview(plan)}
    >
      <span className="plan-body">
        <span className={book ? 'speech' : 'plan-title'}>{plan.name}</span>
        {current && (
          <span className="selected">
            <Check size={17} />
            {t.chosen}
          </span>
        )}
        {!current && active?.id === plan.id && <span className="selected">{t.revised}</span>}
        {book ? (
          blocks.map((block, i) => (
            <span className="prayer-block" key={block}>
              <span>{i + 1}</span>
              {block}
            </span>
          ))
        ) : (
          <OrderSummary plan={plan} />
        )}
      </span>
      <ChevronRight size={19} />
    </button>
  )
}
export function BookChoice({ home, ...props }: ChoiceProps & { home?: boolean }) {
  const Heading = home ? 'h2' : 'h4'
  return (
    <div className="book-choice">
      <OrderSummary plan={bookPlans[0]} shared />
      <Heading>{t.selectBlock}</Heading>
      {!props.active && <span className="order-guide">{t.choose}</span>}
      {bookPlans.map((plan) => (
        <Choice key={plan.id} plan={plan} {...props} />
      ))}
    </div>
  )
}

export function OtherChoices({ plans, ...props }: ChoiceProps & { plans: Plan[] }) {
  return (
    <>
      {presets
        .filter((p) => !isBook(p))
        .map((plan) => (
          <Choice key={plan.id} plan={plan} {...props} />
        ))}
      {plans.length > 0 && <h3>{t.savedPlans}</h3>}
      {plans.map((plan) => (
        <Choice key={plan.id} plan={plan} {...props} />
      ))}
    </>
  )
}
function OrderSummary({ plan, shared = false }: { plan: Plan; shared?: boolean }) {
  const row = (title: string, items: Item[]) =>
    items.length ? (
      <span className="order-line">
        <b>{title}</b> {items.map(label).join(' → ')}
      </span>
    ) : null
  return (
    <span className="order-summary">
      {row(t.opening, plan.before)}
      {row(shared ? t.ten : t.inDecade, shared ? plan.each.slice(0, 1) : plan.each)}
      {!shared && Object.keys(plan.exceptions).length > 0 && (
        <span className="order-line">
          <b>{t.special}</b>{' '}
          {Object.keys(plan.exceptions)
            .map((i) => decadeName(Number(i)))
            .join(', ')}
        </span>
      )}
      {!shared && row(t.atEnd, plan.after)}
    </span>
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
export function OrderPreview({ plan, children }: { plan: Plan; children: React.ReactNode }) {
  const source = sources[plan.id]
  return (
    <div className="order">
      {isBook(plan) && <span className="order-caption">{t.afterTen}</span>}
      <h3>{plan.name}</h3>
      <div className="outline">
        <h4>{t.starting}</h4>
        <div>{plan.before.length ? plan.before.map(label).join(' → ') : t.noneBefore}</div>
        <h4>{t.each}</h4>
        <ol>
          {plan.each.map((item, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: The same prayer can be repeated.
            <li key={i}>{label(item)}</li>
          ))}
        </ol>
        {Object.entries(plan.exceptions).map(([num, items]) => (
          <div className="exception" key={num}>
            <b>{decadeName(Number(num))}</b> · {items.map(label).join(' → ')}
          </div>
        ))}
        <h4>{t.ending}</h4>
        <div>{plan.after.length ? plan.after.map(label).join(' → ') : t.noneAfter}</div>
      </div>
      {children}
      <details>
        <summary>{t.readTexts}</summary>
        {plan.before.length > 0 && (
          <>
            <h4>{t.starting}</h4>
            {isBook(plan) && <p className="opening-notice">{openingNotice}</p>}
            <Texts items={plan.before} />
          </>
        )}
        {decades.map((d, i) => (
          <details key={d.title}>
            <summary>
              {i + 1}. {d.title}
            </summary>
            <p className="intention">{d.intention}</p>
            <Texts items={plan.exceptions[i] ?? plan.each} decade={i} />
          </details>
        ))}
        {plan.after.length > 0 && (
          <>
            <h4>{t.ending}</h4>
            <Texts items={plan.after} decade={14} />
          </>
        )}
      </details>
      {source && (
        <details>
          <summary>{t.planSources}</summary>
          {isBook(plan) ? (
            <p>{t.bookHint}</p>
          ) : (
            <>
              <p>{source[0]}</p>
              <a href={source[1]} target="_blank" rel="noreferrer">
                {t.orderSource}
              </a>
            </>
          )}
          <p>{t.edition}</p>
        </details>
      )}
    </div>
  )
}
