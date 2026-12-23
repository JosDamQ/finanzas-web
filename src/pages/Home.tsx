import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CreditCardView } from '../components/CreditCardView'
import { IconFace, IconGear } from '../components/Icons'
import { BudgetItemRow } from '../components/BudgetItem'
import { MovementRow, MovementSheet } from '../components/Movement'
import { ErrorState } from '../components/States'
import { useToast } from '../components/Toast'
import { errorMessage } from '../lib/api'
import { currentSectionIndex, sectionMath, useTogglePaid } from '../lib/budget'
import { MONTHS, lastDayOfMonth, localParts, money, shortDate } from '../lib/format'
import { registerFaceId } from '../lib/passkeys'
import { useBudgets, useCards, useMe, useMovements, useReviewCount } from '../lib/queries'
import type { Movement } from '../lib/types'

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Guatemala', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export default function Home() {
  const me = useMe()
  const budgets = useBudgets()
  const cards = useCards()
  const review = useReviewCount()
  const latest = useMovements({ limit: '5' })
  const [open, setOpen] = useState<Movement | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const togglePaid = useTogglePaid(toast)
  const [offer, setOffer] = useState(Boolean((location.state as { offerFaceId?: boolean } | null)?.offerFaceId))

  const { y, m, d } = localParts()
  const budget = budgets.data?.find((b) => b.year === y && b.month === m) ?? null
  const index = budget ? Math.min(currentSectionIndex(budget, d), budget.sections.length - 1) : 0
  const section = budget?.sections[index] ?? null
  const math = section ? sectionMath(section) : null
  const total = section?.expenses.length ?? 0
  const paidPct = math && total ? Math.round((math.paidCount / total) * 100) : 0
  const mon = MONTHS[m - 1].slice(0, 3)
  const biweekly = budget?.type === 'bi-weekly' && budget.sections.length > 1
  const range = biweekly ? (index === 0 ? `1–15 ${mon}` : `16–${lastDayOfMonth(y, m)} ${mon}`) : MONTHS[m - 1]
  // Lo pendiente: primero lo atrasado (meses pasados y la quincena anterior) y luego lo de ahora.
  const past = (budgets.data ?? [])
    .filter((b) => b.year * 12 + b.month < y * 12 + m)
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month))
    .map((b) => {
      const name = MONTHS[b.month - 1]
      return { budgetId: b._id, title: `${name.charAt(0).toUpperCase()}${name.slice(1)}${b.year === y ? '' : ` ${b.year}`}`, late: true, items: b.sections.flatMap((s) => s.expenses).filter((e) => !e.isPaid) }
    })
  const current = (budget?.sections ?? []).map((s, i) => ({ budgetId: budget!._id, title: biweekly ? s.title : 'Este mes', late: i < index, items: s.expenses.filter((e) => !e.isPaid) }))
  const pending = [...past, ...current]
    .filter((g) => g.items.length > 0)
    .map((g) => ({ ...g, total: g.items.reduce((a, e) => a + (Number(e.amount) || 0), 0) }))
  const pendingCount = pending.reduce((a, g) => a + g.items.length, 0)

  const activateFaceId = async () => {
    try {
      if (await registerFaceId()) toast('Face ID activado. La próxima vez entrás con tu cara.')
      setOffer(false)
      navigate('.', { replace: true, state: null })
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  return (
    <main className="screen">
      <section className="hero" aria-label="Resumen">
        <div className="row-between">
          <h1 style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.2, minWidth: 0 }}>
            {greeting()}
            {me.data?.name && <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }} className="soft">{me.data.name.split(' ')[0]}</span>}
          </h1>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="pill" style={{ whiteSpace: 'nowrap' }}>{range}</span>
            <Link to="/ajustes" aria-label="Ajustes" className="icon-btn" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}><IconGear /></Link>
          </div>
        </div>
        {budgets.isLoading && <div className="skeleton" style={{ height: 112, opacity: 0.25 }} />}
        {budgets.isError && <p className="soft">{errorMessage(budgets.error)}</p>}
        {budgets.data && !budget && (
          <div className="stack">
            <p className="soft">No tenés presupuesto para {MONTHS[m - 1]}.</p>
            <Link to="/presupuesto" className="btn" style={{ alignSelf: 'flex-start', color: 'var(--accent)' }}>Crear presupuesto</Link>
          </div>
        )}
        {section && math && (
          <Link to="/presupuesto" style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div className="ring" style={{ background: `conic-gradient(#fff 0 ${paidPct}%, rgba(255,255,255,0.22) 0)` }}
              aria-label={`${math.paidCount} de ${total} gastos del presupuesto pagados`}>
              <div>
                <span className="num" style={{ fontSize: 20, fontWeight: 800 }}>{math.paidCount}/{total}</span>
                <span style={{ fontSize: 11 }} className="soft">pagados</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span className="soft" style={{ fontSize: 13 }}>Pisto para gastar {biweekly ? 'esta quincena' : 'este mes'}</span>
              <span className="num" style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 }}>{money(math.toSpend)}</span>
              <span className="soft" style={{ fontSize: 13 }}>
                Te entra {money(math.income, 'GTQ', { decimals: false })} · gastos {money(math.planned, 'GTQ', { decimals: false })} · ahorro {money(math.savings, 'GTQ', { decimals: false })}
              </span>
            </div>
          </Link>
        )}
      </section>

      {offer && (
        <div className="card row-between" style={{ gap: 12 }}>
          <span style={{ color: 'var(--accent)' }}><IconFace size={28} /></span>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>¿Entrar con Face ID la próxima vez?</span>
          <button className="btn sm primary" onClick={activateFaceId}>Activar</button>
          <button className="btn ghost" onClick={() => setOffer(false)} aria-label="Ahora no">No</button>
        </div>
      )}

      {Boolean(review.data?.count) && (
        <Link to="/movimientos?estado=review" className="banner">
          <span className="badge num">{review.data!.count}</span>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Movimientos por revisar</span>
          <span className="accent" style={{ fontWeight: 700, fontSize: 14 }}>Ver</span>
        </Link>
      )}

      {pendingCount > 0 && (
        <section className="card tight" aria-labelledby="pending-title">
          <div className="row-between" style={{ padding: '12px 0 8px' }}>
            <h2 id="pending-title" style={{ fontSize: 15, fontWeight: 800 }}>Te falta pagar <span className="muted num">({pendingCount})</span></h2>
            <span className="num muted" style={{ fontSize: 13, fontWeight: 700 }}>{money(pending.reduce((a, g) => a + g.total, 0))}</span>
          </div>
          <div className="pending-list">
            {pending.map((g, gi) => (
              <div key={gi}>
                {(biweekly || pending.some((p) => p.late)) && (
                  <h3 className={g.late ? 'pending-group warn' : 'pending-group muted'}>
                    <span>{g.title}{g.late && ' · atrasado'}</span>
                    <span className="num">{money(g.total)}</span>
                  </h3>
                )}
                {g.items.map((e, i) => (
                  <BudgetItemRow key={e._id || i} item={e} onToggle={() => e._id && togglePaid(g.budgetId, e._id)} />
                ))}
              </div>
            ))}
            {pendingCount > 4 && <div className="pending-fade" aria-hidden="true" />}
          </div>
        </section>
      )}

      {cards.data && cards.data.length > 0 && (
        <div className={cards.data.length > 2 ? 'card-rail' : 'grid2'} aria-label="Tus tarjetas">
          {cards.data.map((c) => {
            const pct = Math.round(c.usageRatio * 100)
            return (
              <Link key={c._id} to={`/tarjetas/${c._id}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <CreditCardView compact network={c.network} name={c.name} amount={money(c.availableGTQ, 'GTQ', { decimals: false })} sub="Disponible" />
                <span className="muted" style={{ fontSize: 12 }}>
                  <strong className={pct >= 50 ? 'warn' : 'good'}>{pct}% usado</strong> · {c.statement && c.statement.amountGTQ > 0 ? `paga ${money(c.statement.amountGTQ, 'GTQ', { decimals: false })} el ${shortDate(c.statement.dueDate)}` : `nada el ${shortDate(c.nextPaymentDate)}`}
                </span>
              </Link>
            )
          })}
        </div>
      )}

      <div className="row-between">
        <h2 className="section-title">Últimos movimientos</h2>
        <Link to="/movimientos" className="accent" style={{ fontSize: 13, fontWeight: 700 }}>Ver todos</Link>
      </div>
      <div className="card tight">
        {latest.isError && <ErrorState error={latest.error} retry={latest.refetch} />}
        {latest.data?.items.length === 0 && <p className="empty">Todavía no hay movimientos. Tocá Agregar para registrar el primero.</p>}
        {latest.data?.items.map((mv) => <MovementRow key={mv._id} m={mv} cards={cards.data} onOpen={() => setOpen(mv)} />)}
        {latest.isLoading && <div className="skeleton" style={{ height: 160, margin: '8px 0' }} />}
      </div>

      {open && <MovementSheet movement={open} onClose={() => setOpen(null)} />}
    </main>
  )
}
