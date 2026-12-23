import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { MovementRow, MovementSheet } from '../components/Movement'
import { ErrorState, Loading } from '../components/States'
import { IconBack, IconChevron } from '../components/Icons'
import { MONTHS, dayLabel, dayOf, lastDayOfMonth, localParts, money, moneyShort, pad, shortDate, todayISO } from '../lib/format'
import { useAllMovements, useCards, useCategoryMap, useMonthly, useOwedCount, useReviewCount } from '../lib/queries'
import type { MonthTotal, Movement } from '../lib/types'

type Range = 'semana' | 'quincena' | 'mes'

const DAY_MS = 86400000
const isoOf = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10)

/** Periodo de hoy (offset 0) o de antes (−1, −2…). */
function rangeFor(range: Range, offset: number) {
  const { y, m, d } = localParts()
  if (range === 'semana') {
    // Lunes a domingo
    const today = Date.UTC(y, m - 1, d)
    const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY_MS + offset * 7 * DAY_MS
    const from = new Date(monday).toISOString().slice(0, 10)
    const to = new Date(monday + 6 * DAY_MS).toISOString().slice(0, 10)
    return { from, to, label: offset === 0 ? 'Esta semana' : `${shortDate(from)} – ${shortDate(to)}`, month: from.slice(0, 7) }
  }
  // Quincenas y meses contados de corrido, para cruzar de año sin casos especiales
  const half = range === 'quincena' ? (d <= 15 ? 0 : 1) + offset : 0
  const start = new Date(Date.UTC(y, m - 1 + (range === 'mes' ? offset : Math.floor(half / 2)), 1))
  const [yy, mm] = [start.getUTCFullYear(), start.getUTCMonth() + 1]
  const last = lastDayOfMonth(yy, mm)
  const year = yy === y ? '' : ` ${yy}`
  const month = `${yy}-${pad(mm)}`
  if (range === 'mes') return { from: isoOf(yy, mm, 1), to: isoOf(yy, mm, last), label: `${MONTHS[mm - 1]}${year}`, month }
  return half % 2 === 0
    ? { from: isoOf(yy, mm, 1), to: isoOf(yy, mm, 15), label: `1–15 de ${MONTHS[mm - 1]}${year}`, month }
    : { from: isoOf(yy, mm, 16), to: isoOf(yy, mm, last), label: `16–${last} de ${MONTHS[mm - 1]}${year}`, month }
}

const monthNumber = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1

const METHOD_FILTERS = [
  { key: 'credit_card', label: 'Tarjeta' },
  { key: 'cash', label: 'Efectivo' },
  { key: 'debit', label: 'Débito' },
  { key: 'transfer', label: 'Transferencia' },
]

export default function Movements() {
  const [params, setParams] = useSearchParams()
  const reviewOnly = params.get('estado') === 'review'
  const owedOnly = params.get('estado') === 'por-pagar'
  const history = !reviewOnly && !owedOnly
  const [range, setRange] = useState<Range>('mes')
  const [offset, setOffset] = useState(0)
  const [method, setMethod] = useState<string | undefined>()
  const [category, setCategory] = useState<string | undefined>()
  const [open, setOpen] = useState<Movement | null>(null)
  const r = rangeFor(range, offset)
  const cats = useCategoryMap()
  const cards = useCards()
  const reviewCount = useReviewCount()
  const owedCount = useOwedCount()
  // La gráfica termina en el mes actual, o en el elegido si es de hace más de 6 meses.
  const thisMonth = todayISO().slice(0, 7)
  const chartEnd = monthNumber(thisMonth) - monthNumber(r.month) < 6 ? thisMonth : r.month
  const monthly = useMonthly(chartEnd, history && range === 'mes')

  // Todo el rango para la gráfica; la lista se filtra aquí mismo.
  const all = useAllMovements(reviewOnly ? { status: 'review' } : owedOnly ? { owed: '1' } : { from: r.from, to: r.to })
  const rate = (m: Movement) => (m.currency === 'USD' ? cards.data?.find((c) => c._id === m.card)?.exchangeRate || 8 : 1)

  const { expenses, incomes, bars } = useMemo(() => {
    const items = all.data || []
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

  const list = (all.data || []).filter(
    (m) =>
      (!category || m.category === category) &&
      (!method || (m.paymentMethod || 'credit_card') === method),
  )
  const byDay = new Map<string, Movement[]>()
  for (const m of list) byDay.set(dayOf(m.date), [...(byDay.get(dayOf(m.date)) || []), m])
  const groups = [...byDay].map(([day, items]) => ({ day, items })).sort((a, b) => b.day.localeCompare(a.day))
  const owedCards = owedOnly
    ? (cards.data || []).map((card) => ({ card, items: list.filter((m) => m.card === card._id) })).filter((g) => g.items.length > 0)
    : []

  const go = (nextRange: Range, nextOffset: number) => {
    setRange(nextRange)
    setOffset(Math.min(0, nextOffset))
    setCategory(undefined)
  }
  const show = (estado?: string) => {
    setParams(estado ? { estado } : {})
    setMethod(undefined)
    setCategory(undefined)
  }

  return (
    <main className="screen">
      {history ? (
        <>
          <div className="seg" role="group" aria-label="Periodo">
            {(['semana', 'quincena', 'mes'] as Range[]).map((k) => (
              <button key={k} aria-pressed={range === k} onClick={() => go(k, 0)} style={{ textTransform: 'capitalize' }}>{k}</button>
            ))}
          </div>
          <div className="topbar">
            <button className="icon-btn" aria-label="Anterior" onClick={() => go(range, offset - 1)}><IconBack /></button>
            <h1 className="title" style={{ fontSize: 22, textAlign: 'center', flex: 1 }}>{r.label.charAt(0).toUpperCase() + r.label.slice(1)}</h1>
            <button className="icon-btn" aria-label="Siguiente" disabled={offset === 0} onClick={() => go(range, offset + 1)} style={offset === 0 ? { opacity: 0.35 } : undefined}><IconChevron /></button>
          </div>
        </>
      ) : (
        <div className="topbar"><h1 className="title" style={{ fontSize: 22 }}>{reviewOnly ? 'Por revisar' : 'Por pagar'}</h1></div>
      )}

      {history && (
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

          {range === 'mes' && monthly.data && <MonthlyChart data={monthly.data} selected={r.month} onSelect={(ym) => go('mes', monthNumber(ym) - monthNumber(thisMonth))} />}
        </>
      )}

      {owedOnly && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span className="num" style={{ fontSize: 38, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1 }}>{money(expenses)}</span>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>Consumos de tus tarjetas sin pagar, de cualquier mes. Deslizá uno a la izquierda para marcarlo pagado. Las cuotas se pagan en cada tarjeta.</p>
        </div>
      )}

      <div className="chips" role="group" aria-label="Filtros">
        <button className="chip" aria-pressed={history && !method && !category} onClick={() => show()}>Todos</button>
        <button className="chip" aria-pressed={owedOnly} onClick={() => show(owedOnly ? undefined : 'por-pagar')}>
          Por pagar{owedCount.data?.total ? ` · ${owedCount.data.total}` : ''}
        </button>
        <button className="chip warn" aria-pressed={reviewOnly} onClick={() => show(reviewOnly ? undefined : 'review')}>
          Por revisar{reviewCount.data?.count ? ` · ${reviewCount.data.count}` : ''}
        </button>
        {!owedOnly && METHOD_FILTERS.map((f) => (
          <button key={f.key} className="chip" aria-pressed={method === f.key} onClick={() => setMethod(method === f.key ? undefined : f.key)}>{f.label}</button>
        ))}
      </div>

      {all.isLoading && <Loading />}
      {all.isError && <ErrorState error={all.error} retry={all.refetch} />}
      {all.data && list.length === 0 && (
        <p className="empty">{reviewOnly ? 'Nada por revisar. Todo en orden.' : owedOnly ? 'No debés ningún consumo. Todo pagado.' : 'No hay movimientos con estos filtros.'}</p>
      )}
      {owedCards.map(({ card, items }) => (
        <section key={card._id} className="stack" style={{ gap: 6 }}>
          <h2 className="date-head row-between">
            <span>{card.name}</span>
            <span className="num">{money(items.reduce((a, m) => a + m.amount * rate(m), 0))}</span>
          </h2>
          <div className="card tight">
            {items.map((m) => <MovementRow key={m._id} m={m} cards={cards.data} byCard onOpen={() => setOpen(m)} />)}
          </div>
        </section>
      ))}
      {!owedOnly && groups.map((g) => (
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

/** Gasto total de cada mes. Tocar una barra abre ese mes. */
function MonthlyChart({ data, selected, onSelect }: { data: MonthTotal[]; selected: string; onSelect: (month: string) => void }) {
  const top = Math.max(1, ...data.map((d) => d.expenses))
  return (
    <section className="card stack" aria-labelledby="monthly-title" style={{ gap: 10 }}>
      <h2 id="monthly-title" style={{ fontSize: 15, fontWeight: 800 }}>Gastado por mes</h2>
      <div className="months">
        {data.map((d) => {
          const name = MONTHS[Number(d.month.slice(5)) - 1]
          return (
            <button key={d.month} aria-pressed={d.month === selected} onClick={() => onSelect(d.month)} aria-label={`${name} ${d.month.slice(0, 4)}: ${money(d.expenses)}`}>
              <span className="num val">{d.expenses ? moneyShort(d.expenses) : '–'}</span>
              <span className="bar-m" style={{ height: Math.max(3, Math.round((d.expenses / top) * 84)) }} />
              <span className="lbl">{name.slice(0, 3)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
