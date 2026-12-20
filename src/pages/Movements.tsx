import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { MovementRow, MovementSheet } from '../components/Movement'
import { ErrorState, Loading } from '../components/States'
import { MONTHS, dayLabel, lastDayOfMonth, localParts, money, moneyShort, pad, todayISO } from '../lib/format'
import { useCards, useCategoryMap, useCurrentSummary, useMovements, useReviewCount } from '../lib/queries'
import type { Movement } from '../lib/types'

type Range = 'semana' | 'quincena' | 'mes'

function rangeFor(range: Range) {
  const { y, m, d } = localParts()
  const ym = `${y}-${pad(m)}`
  if (range === 'mes') return { from: `${ym}-01`, to: `${ym}-${pad(lastDayOfMonth(y, m))}`, label: MONTHS[m - 1] }
  if (range === 'quincena')
    return d <= 15
      ? { from: `${ym}-01`, to: `${ym}-15`, label: `1–15 de ${MONTHS[m - 1]}` }
      : { from: `${ym}-16`, to: `${ym}-${pad(lastDayOfMonth(y, m))}`, label: `16–${lastDayOfMonth(y, m)} de ${MONTHS[m - 1]}` }
  // Semana: lunes a hoy
  const now = new Date()
  const weekday = (new Date(`${todayISO()}T12:00:00-06:00`).getUTCDay() + 6) % 7
  return { from: todayISO(new Date(now.getTime() - weekday * 86400000)), to: todayISO(), label: 'esta semana' }
}

const METHOD_FILTERS = [
  { key: 'credit_card', label: 'Tarjeta' },
  { key: 'cash', label: 'Efectivo' },
  { key: 'debit', label: 'Débito' },
  { key: 'transfer', label: 'Transferencia' },
]

export default function Movements() {
  const [params, setParams] = useSearchParams()
  const reviewOnly = params.get('estado') === 'review'
  const [range, setRange] = useState<Range>('mes')
  const [method, setMethod] = useState<string | undefined>()
  const [category, setCategory] = useState<string | undefined>()
  const [open, setOpen] = useState<Movement | null>(null)
  const r = rangeFor(range)
  const cats = useCategoryMap()
  const cards = useCards()
  const reviewCount = useReviewCount()
  const summary = useCurrentSummary()

  // Todo el rango para la gráfica; la lista se filtra aquí mismo.
  const all = useMovements(reviewOnly ? { status: 'review', limit: '200' } : { from: r.from, to: r.to, limit: '200' })
  const rate = (m: Movement) => (m.currency === 'USD' ? cards.data?.find((c) => c._id === m.card)?.exchangeRate || 8 : 1)

  const { expenses, incomes, bars, planTotal } = useMemo(() => {
    const items = all.data?.items || []
    const byCat = new Map<string, number>()
    let expenses = 0
    let incomes = 0
    for (const m of items) {
      const q = m.amount * rate(m)
      if (m.type === 'income') incomes += q
      else {
        expenses += q
        byCat.set(m.category, (byCat.get(m.category) || 0) + q)
      }
    }
    // Lo planeado por categoría en el presupuesto (mes completo o la quincena actual).
    const plan = new Map<string, number>()
    const s = summary.data
    if (s && range !== 'semana') {
      const sections = range === 'mes' ? s.sections : [s.sections[s.currentSection ?? 0]]
      for (const sec of sections) for (const l of sec.lines) if (l.category) plan.set(l.category, (plan.get(l.category) || 0) + l.planned)
    }
    const bars = [...byCat.entries()]
      .map(([key, spent]) => ({ key, spent, plan: plan.get(key) || 0 }))
      .sort((a, b) => b.spent - a.spent)
    const planTotal = [...plan.values()].reduce((a, b) => a + b, 0)
    return { expenses, incomes, bars, planTotal }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all.data, summary.data, range, cards.data])

  const max = Math.max(1, ...bars.map((b) => Math.max(b.spent, b.plan)))
  const px = (v: number) => `${Math.max(80, Math.round((v / max) * 200))}px`

  const list = (all.data?.items || []).filter(
    (m) =>
      (!category || m.category === category) &&
      (!method || (m.paymentMethod || 'credit_card') === method),
  )
  const groups: { day: string; items: Movement[] }[] = []
  for (const m of list) {
    const day = todayISO(new Date(m.date))
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.items.push(m)
    else groups.push({ day, items: [m] })
  }

  const over = planTotal > 0 ? expenses - planTotal : 0

  return (
    <main className="screen">
      <div className="topbar">
        <h1 className="title" style={{ fontSize: 22, textTransform: 'capitalize' }}>{reviewOnly ? 'Por revisar' : r.label}</h1>
        {!reviewOnly && (
          <div className="seg" role="group" aria-label="Periodo">
            {(['semana', 'quincena', 'mes'] as Range[]).map((k) => (
              <button key={k} aria-pressed={range === k} onClick={() => { setRange(k); setCategory(undefined) }} style={{ textTransform: 'capitalize' }}>{k}</button>
            ))}
          </div>
        )}
      </div>

      {!reviewOnly && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            {over !== 0 && (
              <span style={{ fontSize: 12, fontWeight: 700 }} className={over > 0 ? 'warn' : 'good'}>
                {over > 0 ? `${money(over, 'GTQ', { decimals: false })} sobre el presupuesto` : `${money(-over, 'GTQ', { decimals: false })} debajo del presupuesto`}
              </span>
            )}
            <span className="num" style={{ fontSize: 38, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1 }}>{money(expenses)}</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="chip num" style={{ height: 32 }}>− {money(expenses, 'GTQ', { decimals: false })} gastos</span>
              <span className="chip num good" style={{ height: 32 }}>+ {money(incomes, 'GTQ', { decimals: false })} ingresos</span>
            </div>
          </div>

          {bars.length > 0 && (
            <div className="bars" role="group" aria-label="Gasto por categoría. Tocá una para filtrar">
              {bars.map((b) => {
                const c = cats(b.key)
                const pct = b.plan ? Math.round((b.spent / b.plan) * 100) : null
                return (
                  <button key={b.key} className="col" aria-pressed={category === b.key} onClick={() => setCategory(category === b.key ? undefined : b.key)}
                    aria-label={`${c.name}: ${money(b.spent)}${pct !== null ? `, ${pct}% de lo planeado` : ', sin plan'}`}>
                    {b.plan > 0 && <span className="plan" style={{ height: px(b.plan) }} />}
                    <span className="fill" style={{ height: px(b.spent), background: `color-mix(in srgb, ${c.color} 28%, #fff)` }}>
                      <span style={{ fontSize: 22, lineHeight: 1.2 }} aria-hidden="true">{c.icon}</span>
                      <span className="num" style={{ fontSize: 13, fontWeight: 800 }}>{moneyShort(b.spent)}</span>
                      <span className="num" style={{ fontSize: 11, fontWeight: 600, color: pct === null || pct > 100 ? '#B33D0A' : '#4A505C' }}>{pct === null ? 'sin plan' : `${pct}%`}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      <div className="chips" role="group" aria-label="Filtros">
        <button className="chip" aria-pressed={!reviewOnly && !method && !category} onClick={() => { setParams({}); setMethod(undefined); setCategory(undefined) }}>Todos</button>
        <button className="chip warn" aria-pressed={reviewOnly} onClick={() => setParams(reviewOnly ? {} : { estado: 'review' })}>
          Por revisar{reviewCount.data?.count ? ` · ${reviewCount.data.count}` : ''}
        </button>
        {METHOD_FILTERS.map((f) => (
          <button key={f.key} className="chip" aria-pressed={method === f.key} onClick={() => setMethod(method === f.key ? undefined : f.key)}>{f.label}</button>
        ))}
      </div>

      {all.isLoading && <Loading />}
      {all.isError && <ErrorState error={all.error} retry={all.refetch} />}
      {all.data && list.length === 0 && (
        <p className="empty">{reviewOnly ? 'Nada por revisar. Todo en orden.' : 'No hay movimientos con estos filtros.'}</p>
      )}
      {groups.map((g) => (
        <section key={g.day} className="stack" style={{ gap: 6 }}>
          <h2 className="date-head">{dayLabel(`${g.day}T12:00:00-06:00`)}</h2>
          <div className="card tight">
            {g.items.map((m) => <MovementRow key={m._id} m={m} cards={cards.data} onOpen={() => setOpen(m)} />)}
          </div>
        </section>
      ))}

      {open && <MovementSheet movement={open} onClose={() => setOpen(null)} />}
    </main>
  )
}
