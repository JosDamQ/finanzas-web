import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { MovementRow, MovementSheet } from '../components/Movement'
import { ErrorState, Loading } from '../components/States'
import { MONTHS, dayLabel, lastDayOfMonth, localParts, money, moneyShort, pad, todayISO } from '../lib/format'
import { useCards, useCategoryMap, useMovements, useReviewCount } from '../lib/queries'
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

  // Todo el rango para la gráfica; la lista se filtra aquí mismo.
  const all = useMovements(reviewOnly ? { status: 'review', limit: '200' } : { from: r.from, to: r.to, limit: '200' })
  const rate = (m: Movement) => (m.currency === 'USD' ? cards.data?.find((c) => c._id === m.card)?.exchangeRate || 8 : 1)

  const { expenses, incomes, bars } = useMemo(() => {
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
    const bars = [...byCat.entries()].map(([key, spent]) => ({ key, spent })).sort((a, b) => b.spent - a.spent)
    return { expenses, incomes, bars }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all.data, cards.data])

  const max = Math.max(1, ...bars.map((b) => b.spent))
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
            <span className="muted" style={{ fontSize: 12, fontWeight: 700 }}>Gastado</span>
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
                const share = expenses ? Math.round((b.spent / expenses) * 100) : 0
                return (
                  <button key={b.key} className="col" aria-pressed={category === b.key} onClick={() => setCategory(category === b.key ? undefined : b.key)}
                    aria-label={`${c.name}: ${money(b.spent)}, ${share}% de lo gastado`}>
                    <span className="fill" style={{ height: px(b.spent), background: `color-mix(in srgb, ${c.color} 28%, #fff)` }}>
                      <span style={{ fontSize: 22, lineHeight: 1.2 }} aria-hidden="true">{c.icon}</span>
                      <span className="num" style={{ fontSize: 13, fontWeight: 800 }}>{moneyShort(b.spent)}</span>
                      <span className="num" style={{ fontSize: 11, fontWeight: 600, color: '#4A505C' }}>{share}%</span>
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
