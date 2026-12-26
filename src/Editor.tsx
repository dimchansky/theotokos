import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { decades, label, names, preferences as t } from './content'
import { type Item, type Kind, type Plan, validPlan } from './engine'

function Group({
  items,
  change,
  each = false,
}: {
  items: Item[]
  change: (items: Item[]) => void
  each?: boolean
}) {
  function swap(i: number, j: number) {
    const result = items.slice()
    ;[result[i], result[j]] = [result[j], result[i]]
    change(result)
  }
  const choices = (Object.keys(names) as Kind[]).filter((k) =>
    each ? k !== 'hail' : !['hail', 'hymn', 'petition'].includes(k),
  )
  return (
    <div className="group">
      {items.map((it, i) => {
        const title = label(it)
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: Ordered slots use controlled fields and may contain identical prayers.
          <div className="slot" key={i}>
            <div className="row">
              <span>
                {i + 1}. {title}
              </span>
              <button
                type="button"
                aria-label={t.moveUp(title)}
                disabled={i === 0}
                onClick={() => swap(i, i - 1)}
              >
                <ArrowUp />
              </button>
              <button
                type="button"
                aria-label={t.moveDown(title)}
                disabled={i === items.length - 1}
                onClick={() => swap(i, i + 1)}
              >
                <ArrowDown />
              </button>
              {it !== 'hail' ? (
                <button
                  type="button"
                  aria-label={t.removePrayer(title)}
                  onClick={() => change(items.filter((_, idx) => idx !== i))}
                >
                  <Trash2 />
                </button>
              ) : (
                <span className="spacer" />
              )}
            </div>
            {typeof it !== 'string' && (
              <>
                <input
                  aria-label={t.prayerTitle}
                  placeholder={t.prayerTitle}
                  value={it.title}
                  maxLength={70}
                  onChange={(e) =>
                    change(items.map((item, k) => (k === i ? { ...it, title: e.target.value } : item)))
                  }
                />
                <textarea
                  aria-label={t.prayerText}
                  placeholder={t.prayerText}
                  value={it.text}
                  rows={5}
                  maxLength={18000}
                  onChange={(e) =>
                    change(items.map((item, k) => (k === i ? { ...it, text: e.target.value } : item)))
                  }
                />
              </>
            )}
          </div>
        )
      })}
      <label className="add">
        <Plus />
        <select
          aria-label={t.addPrayer}
          value=""
          onChange={(e) =>
            change([
              ...items,
              e.target.value === 'custom' ? { title: '', text: '' } : (e.target.value as Kind),
            ])
          }
        >
          <option value="" disabled>
            {t.addPrayer}
          </option>
          {choices.map((k) => (
            <option key={k} value={k}>
              {names[k]}
            </option>
          ))}
          <option value="custom">{t.customText}</option>
        </select>
      </label>
    </div>
  )
}
export function Editor({
  base,
  plans,
  onSave,
}: {
  base: Plan
  plans: Plan[]
  onSave: (p: Plan) => void
}) {
  const [p, set] = useState(base)
  const [exception, choose] = useState(0)
  function edit(items?: Item[]) {
    const exceptions = { ...p.exceptions }
    if (items) exceptions[exception] = items
    else delete exceptions[exception]
    set({ ...p, exceptions })
  }
  return (
    <>
      <label className="field">
        {t.planTitle}
        <input maxLength={65} value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} />
      </label>
      {plans.some((other) => other.id !== p.id && other.name.trim() === p.name.trim()) && (
        <p role="status">{t.sameName}</p>
      )}
      <h3>{t.beforeRule}</h3>
      <Group items={p.before} change={(before) => set({ ...p, before })} />
      <h3>{t.eachDecade}</h3>
      <p>{t.decadeHint}</p>
      <Group each items={p.each} change={(each) => set({ ...p, each })} />
      <h3>{t.customOrder}</h3>
      <select
        aria-label={t.selectDecade}
        value={exception}
        onChange={(e) => choose(Number(e.target.value))}
      >
        {decades.map((d, i) => (
          <option key={d.title} value={i}>
            {p.exceptions[i] ? '✦ ' : ''}
            {i + 1}. {d.title}
          </option>
        ))}
      </select>
      {p.exceptions[exception] ? (
        <>
          <Group each items={p.exceptions[exception]} change={edit} />
          <button type="button" className="link" onClick={() => edit()}>
            {t.restoreOrder}
          </button>
        </>
      ) : (
        <button type="button" className="link" onClick={() => edit([...p.each])}>
          {t.customizeDecade}
        </button>
      )}
      {(p.exceptions[12] ?? p.each).includes('psalm') &&
        (p.exceptions[12] ?? p.each).includes('hymn') && <p role="status">{t.psalmHint}</p>}
      <h3>{t.afterRule}</h3>
      <Group items={p.after} change={(after) => set({ ...p, after })} />
      <p>{validPlan(p) ? t.savedPlanHint : t.incompletePrayer}</p>
      <button type="button" className="primary" disabled={!validPlan(p)} onClick={() => onSave(p)}>
        {t.savePlan}
      </button>
    </>
  )
}
