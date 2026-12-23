import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CreditCardView } from '../components/CreditCardView'
import { IconBack, IconCheck, IconEdit, IconPlus } from '../components/Icons'
import { Sheet } from '../components/Sheet'
import { SwipeAction } from '../components/Swipe'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { dayOf, longDate, money, shortDate, todayISO } from '../lib/format'
import type { CreditCard, Installment, Movement } from '../lib/types'
import { useCard, useCategoryMap, useRefreshMoney } from '../lib/queries'

/** Qué se marca pagado: todo lo que se debe o solo lo de la próxima fecha. */
type Scope = 'all' | 'statement'
type Act = (path: string, message: string, method?: 'post' | 'del') => Promise<boolean>

export default function CardDetail() {
  const { id = '' } = useParams()
  const q = useCard(id)
  const navigate = useNavigate()
  const refresh = useRefreshMoney()
  const toast = useToast()
  const cats = useCategoryMap()
  const [showPaid, setShowPaid] = useState(false)
  const [adding, setAdding] = useState(false)
  const [paying, setPaying] = useState<Scope | null>(null)
  const [openPlan, setOpenPlan] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [showDone, setShowDone] = useState(false)

  const closePaying = useCallback(() => setPaying(null), [])
  const closePlan = useCallback(() => setOpenPlan(null), [])
  const closeEdit = useCallback(() => setEditing(false), [])

  if (q.isLoading) return <Loading />
  if (q.isError) return <main className="screen"><ErrorState error={q.error} retry={q.refetch} /></main>
  const { card, transactions, installments } = q.data!
  const pct = Math.round(card.usageRatio * 100)
  const unpaid = transactions.filter((t) => !t.isPaid)
  const st = card.statement
  const forThisPayment = unpaid.filter((t) => dayOf(t.date) <= st.cutoffDate)
  const forNextPayment = unpaid.filter((t) => dayOf(t.date) > st.cutoffDate)
  const active = installments.filter((i) => i.paidInstallments < i.totalInstallments)
  const done = installments.filter((i) => i.paidInstallments >= i.totalInstallments)
  const plan = installments.find((i) => i._id === openPlan)

  const act: Act = async (path, msg, method = 'post') => {
    try {
      await api[method](path)
      await refresh()
      toast(msg)
      return true
    } catch (e) {
      toast(errorMessage(e))
      return false
    }
  }

  const row = (t: Movement) => {
    const c = cats(t.category)
    const payable = !t.isPaid && t.type !== 'income'
    const payOne = () =>
      window.confirm(`¿Marcar "${t.merchant || t.description}" como pagado? Se descuenta de lo que debés en ${card.name}.`) &&
      act(`/credit-cards/transactions/${t._id}/pay`, 'Consumo marcado como pagado.')
    return (
      <SwipeAction key={t._id} label="Pagar" onAction={payable ? () => payOne() : undefined}>
        <div className="list-row">
          <span className="emoji" style={{ background: 'var(--surface-2)' }} aria-hidden="true">{c.icon}</span>
          <span className="row-main">
            <span>{t.merchant || t.description}</span>
            <span className="row-sub">{shortDate(t.date)} · {money(t.amount, t.currency)}{t.type === 'income' ? '' : t.isPaid ? ' · pagado' : ' · pendiente'}</span>
          </span>
          {payable && (
            <button className="btn sm" onClick={payOne} aria-label={`Marcar ${t.merchant || t.description} como pagado`} style={{ color: 'var(--accent)', background: 'var(--accent-soft)' }}>Pagar</button>
          )}
        </div>
      </SwipeAction>
    )
  }

  return (
    <main className="screen">
      <div className="topbar">
        <button className="icon-btn" aria-label="Atrás" onClick={() => navigate('/tarjetas')}><IconBack /></button>
        <h1 className="title-sm" style={{ flex: 1 }}>{card.name}</h1>
        <Link to={`/tarjetas/${card._id}/editar`} className="btn sm" style={{ color: 'var(--accent)' }}><IconEdit size={16} />Editar</Link>
      </div>

      <CreditCardView network={card.network} name={card.name} amount={money(card.availableGTQ)} sub={`Disponible de ${money(card.limitGTQ, 'GTQ', { decimals: false })}`} />

      <div className="card stack">
        <div className="row-between" style={{ fontSize: 13 }}>
          <span style={{ fontWeight: 700 }}>Usado {money(card.totalDebtGTQ)} <span className={pct >= 50 ? 'warn' : 'good'}>· {pct}%</span></span>
          {card.availableUSD !== null && <span className="muted num">≈ ${card.availableUSD.toFixed(2)}</span>}
        </div>
        <div className="bar" aria-hidden="true"><span style={{ width: `${Math.min(100, pct)}%`, background: pct >= 90 ? 'var(--warn-strong)' : pct >= 50 ? '#E8590C' : 'var(--accent)' }} /></div>
        <div className="grid3" style={{ fontSize: 12 }}>
          <span className="muted">Corte<br /><strong style={{ color: 'var(--ink)', fontSize: 14 }}>día {card.cutoffDay}</strong></span>
          <span className="muted">Pago<br /><strong style={{ color: 'var(--ink)', fontSize: 14 }}>día {card.paymentDay}</strong></span>
          <span className="muted">Para cuotas<br /><strong className="num" style={{ color: 'var(--ink)', fontSize: 14 }}>{money(card.availableInstallmentsGTQ, 'GTQ', { decimals: false })}</strong></span>
        </div>
      </div>

      <div className="card stack" style={{ gap: 10 }}>
        <div className="row-between">
          <span className="row-main">
            <span style={{ fontWeight: 700 }}>A pagar el {shortDate(st.dueDate)}</span>
            <span className="row-sub">Lo de hasta el corte del {shortDate(st.cutoffDate)}{st.closed ? '' : ' (todavía no cierra)'}</span>
          </span>
          <strong className="num" style={{ fontSize: 22 }}>{money(st.amountGTQ)}</strong>
        </div>
        {(st.transactionsCount > 0 || st.installmentsCount > 0) && (
          <span className="row-sub">
            {[st.transactionsCount > 0 && `${st.transactionsCount} consumo${st.transactionsCount > 1 ? 's' : ''} ${money(st.transactionsGTQ)}`, st.installmentsCount > 0 && `${st.installmentsCount} cuota${st.installmentsCount > 1 ? 's' : ''} ${money(st.installmentsGTQ)}`].filter(Boolean).join(' · ')}
          </span>
        )}
        {st.amountGTQ > 0 && st.nextAmountGTQ > 0 && (
          <button className="btn" onClick={() => setPaying('statement')} style={{ color: 'var(--accent)', background: 'var(--accent-soft)' }}>Ya pagué lo del {shortDate(st.dueDate)}</button>
        )}
        <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
          <span className="row-main">
            <span>Para el {shortDate(st.nextDueDate)}</span>
            <span className="row-sub">Lo de después del corte</span>
          </span>
          <span className="num muted" style={{ fontWeight: 700 }}>{money(st.nextAmountGTQ)}</span>
        </div>
        <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
          <span className="row-main">
            <span style={{ fontWeight: 800 }}>Total a pagar</span>
            <span className="row-sub">Si la pagás completa hoy</span>
          </span>
          <strong className="num accent" style={{ fontSize: 22 }}>{money(Math.max(0, card.totalDebtGTQ))}</strong>
        </div>
        {card.totalDebtGTQ > 0 && <button className="btn" onClick={() => setPaying('all')} style={{ color: 'var(--accent)', background: 'var(--accent-soft)' }}>Ya la pagué completa</button>}
      </div>

      <div className="row-between">
        <h2 className="section-title">Cuotas</h2>
        <button className="btn sm" onClick={() => setAdding(true)} style={{ color: 'var(--accent)' }}><IconPlus size={14} stroke={3} />Nueva</button>
      </div>
      <div className="card tight">
        {active.length === 0 && <p className="empty">Sin cuotas activas.</p>}
        {[...active, ...(showDone ? done : [])].map((i) => {
          const finished = i.paidInstallments >= i.totalInstallments
          const progress = Math.round((i.paidInstallments / i.totalInstallments) * 100)
          return (
            <div key={i._id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <div className="row-between">
                <button onClick={() => setOpenPlan(i._id)} aria-label={`Ver detalle de ${i.description}`} style={{ flex: 1, minWidth: 0, minHeight: 44, border: 0, padding: 0, background: 'none', textAlign: 'left' }}>
                  <span className="row-main">
                    <span>{i.description}</span>
                    <span className="row-sub">{i.paidInstallments}/{i.totalInstallments} pagadas · {money(i.amountPerInstallment, i.currency)} al mes</span>
                  </span>
                </button>
                {!finished && <button className="btn sm primary" onClick={() => act(`/credit-cards/installments/${i._id}/pay`, 'Cuota pagada.')}>Pagar</button>}
              </div>
              <div className="bar" aria-label={`${progress}% pagado`}><span style={{ width: `${progress}%`, background: 'var(--accent)' }} /></div>
              <button className="row-between row-sub" onClick={() => setOpenPlan(i._id)} aria-hidden="true" tabIndex={-1} style={{ minHeight: 32, border: 0, padding: 0, background: 'none' }}>
                <span>{finished ? 'Terminada' : <>Faltan {money(i.remainingAmount, i.currency)}{i.pendingInstallments > 0 ? ` · ${i.pendingInstallments} pendiente${i.pendingInstallments > 1 ? 's' : ''}` : ''}</>}</span>
                <span className="accent" style={{ fontWeight: 700 }}>Ver detalle</span>
              </button>
            </div>
          )
        })}
      </div>

      {done.length > 0 && (
        <button className="btn ghost" onClick={() => setShowDone(!showDone)} style={{ alignSelf: 'flex-start' }}>{showDone ? 'Ocultar terminadas' : `Ver terminadas (${done.length})`}</button>
      )}

      <div className="row-between">
        <h2 className="section-title">Consumos</h2>
        <button className="btn ghost" onClick={() => setShowPaid(!showPaid)}>{showPaid ? 'Solo pendientes' : 'Ver pagados'}</button>
      </div>
      {showPaid ? (
        <div className="card tight">
          {transactions.length === 0 && <p className="empty">Sin consumos.</p>}
          {transactions.map(row)}
        </div>
      ) : unpaid.length === 0 ? (
        <div className="card tight"><p className="empty">Nada pendiente en esta tarjeta.</p></div>
      ) : (
        <>
          {forThisPayment.length > 0 && (
            <>
              <p className="muted" style={{ fontSize: 13, fontWeight: 700, margin: '4px 4px -4px' }}>Para pagar el {shortDate(st.dueDate)}</p>
              <div className="card tight">{forThisPayment.map(row)}</div>
            </>
          )}
          {forNextPayment.length > 0 && (
            <>
              <p className="muted" style={{ fontSize: 13, fontWeight: 700, margin: '4px 4px -4px' }}>Después del corte · para el {shortDate(st.nextDueDate)}</p>
              <div className="card tight">{forNextPayment.map(row)}</div>
            </>
          )}
        </>
      )}

      {paying && (
        <PaySheet card={card} scope={paying} onClose={closePaying}
          consumos={paying === 'all' ? unpaid.length : st.transactionsCount}
          cuotas={paying === 'all' ? installments.reduce((a, i) => a + i.pendingInstallments, 0) : st.installmentsCount} />
      )}
      {plan && !editing && <PlanSheet plan={plan} act={act} onEdit={() => setEditing(true)} onClose={closePlan} />}
      {plan && editing && <InstallmentSheet cardId={card._id} plan={plan} onClose={closeEdit} />}
      {adding && <InstallmentSheet cardId={card._id} onClose={() => setAdding(false)} />}
    </main>
  )
}

/** Confirma antes de marcar lo que se debe: toda la tarjeta o solo la próxima fecha. */
function PaySheet({ card, scope, consumos, cuotas, onClose }: { card: CreditCard; scope: Scope; consumos: number; cuotas: number; onClose: () => void }) {
  const refresh = useRefreshMoney()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const st = card.statement
  const all = scope === 'all'
  const total = all ? card.totalDebtGTQ : st.amountGTQ
  const what = [consumos > 0 && `${consumos} consumo${consumos > 1 ? 's' : ''}`, cuotas > 0 && `${cuotas} cuota${cuotas > 1 ? 's' : ''}`].filter(Boolean).join(' y ')

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.post(`/credit-cards/${card._id}/pay-all`, { total, scope })
      await refresh()
      toast(all ? `${card.name} pagada completa.` : `Pago del ${shortDate(st.dueDate)} marcado.`)
      onClose()
    } catch (e) {
      // Si el total cambió, se trae el nuevo para confirmar de nuevo.
      setError(errorMessage(e))
      await refresh()
      setBusy(false)
    }
  }

  return (
    <Sheet title={all ? 'Pagar tarjeta completa' : 'Pagar la próxima fecha'} onClose={onClose}>
      <h2 className="title-sm">{all ? `¿Ya pagaste ${card.name} completa?` : `¿Ya pagaste lo del ${shortDate(st.dueDate)} de ${card.name}?`}</h2>
      <strong className="num" style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>{money(total)}</strong>
      <p className="muted">Se marcan como pagados {what}. {all ? 'Las cuotas de los próximos meses no cambian.' : `Lo de después del corte (${money(st.nextAmountGTQ)}) sigue pendiente para el ${shortDate(st.nextDueDate)}.`}</p>
      <p className="muted" style={{ fontSize: 13 }}>Esto solo lo anota aquí; el pago lo hacés vos en tu banco.</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={confirm} disabled={busy}>{busy ? 'Marcando…' : all ? 'Sí, marcar todo pagado' : 'Sí, marcar pagado'}</button>
      <button className="btn" onClick={onClose} disabled={busy} style={{ background: 'var(--surface-2)' }}>Cancelar</button>
    </Sheet>
  )
}

/** Desglose de una compra en cuotas: cuándo se pagó cada una y cuándo tocan las que faltan. */
function PlanSheet({ plan: i, act, onEdit, onClose }: { plan: Installment; act: Act; onEdit: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const today = todayISO()
  const finished = i.paidInstallments >= i.totalInstallments
  const paidDate = new Map((i.payments || []).map((p) => [p.number, p.date]))
  const facts: [string, string][] = [
    ['Compra', longDate(i.startDate)],
    ['Total', money(i.totalAmount, i.currency)],
    ['Cuotas', `${i.totalInstallments} de ${money(i.amountPerInstallment, i.currency)}`],
    ['Pagado', money(i.totalAmount - i.remainingAmount, i.currency)],
    ['Falta', money(i.remainingAmount, i.currency)],
  ]

  const run = async (question: string | null, path: string, msg: string, method?: 'del') => {
    if (question && !window.confirm(question)) return
    setBusy(true)
    const ok = await act(`/credit-cards/installments/${i._id}${path}`, msg, method)
    if (ok && method === 'del') return onClose()
    setBusy(false)
  }

  return (
    <Sheet title={`Detalle de ${i.description}`} onClose={onClose}>
      <div className="row-between">
        <h2 className="title-sm" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{i.description}</h2>
        <button className="btn sm" onClick={onEdit} disabled={busy} style={{ color: 'var(--accent)', background: 'var(--surface-2)', flexShrink: 0 }}><IconEdit size={16} /> Editar</button>
      </div>
      <div className="sum-lines">
        {facts.map(([label, value]) => (
          <div key={label} className="row-between" style={{ minHeight: 32, fontSize: 14 }}>
            <span className="muted">{label}</span>
            <strong className="num">{value}</strong>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {!finished && <button className="btn primary" style={{ flex: 1 }} disabled={busy} onClick={() => run(null, '/pay', 'Cuota pagada.')}>Pagar cuota {i.paidInstallments + 1}</button>}
        {i.paidInstallments > 0 && (
          <button className="btn" disabled={busy} style={{ flex: 1, background: 'var(--surface-2)' }}
            onClick={() => run(`¿Deshacer el último pago de "${i.description}"? Queda en ${i.paidInstallments - 1} de ${i.totalInstallments} pagadas.`, '/unpay', 'Se deshizo el último pago.')}>Deshacer último pago</button>
        )}
      </div>
      <ol className="plan-list">
        {Array.from({ length: i.totalInstallments }, (_, k) => {
          const n = k + 1
          const paid = n <= i.paidInstallments
          const due = i.dueDates?.[k]
          const date = paidDate.get(n)
          const late = !paid && Boolean(due && due < today)
          const text = paid ? (date ? `Pagada el ${longDate(date)}` : 'Pagada') : due ? `${late ? 'Venció' : 'Se paga'} el ${longDate(due)}` : 'Pendiente'
          return (
            <li key={n}>
              <span className="n num" data-paid={paid || undefined}>{paid ? <IconCheck size={14} stroke={3.5} /> : n}</span>
              <span className="row-main">
                <span>Cuota {n}{!paid && n <= i.paidInstallments + i.pendingInstallments ? ' · ya cobrada' : ''}</span>
                <span className={late ? 'row-sub warn' : 'row-sub'}>{text}</span>
              </span>
              <span className={paid ? 'num muted' : 'num'} style={{ fontWeight: 700 }}>{money(i.amountPerInstallment, i.currency)}</span>
            </li>
          )
        })}
      </ol>
      <button className="btn danger" disabled={busy}
        onClick={() => run(`¿Eliminar "${i.description}" con todo su historial de pagos? No se puede deshacer.${finished ? '' : ` Dejan de contar los ${money(i.remainingAmount, i.currency)} que faltan.`}`, '', 'Cuotas eliminadas.', 'del')}>Eliminar</button>
    </Sheet>
  )
}

/** Crea una compra en cuotas o, si recibe `plan`, la edita sin tocar los pagos ya hechos. */
function InstallmentSheet({ cardId, plan, onClose }: { cardId: string; plan?: Installment; onClose: () => void }) {
  const refresh = useRefreshMoney()
  const toast = useToast()
  const [f, setF] = useState(() => plan
    ? { description: plan.description, totalAmount: String(plan.totalAmount), totalInstallments: String(plan.totalInstallments), currency: plan.currency as string, startDate: dayOf(plan.startDate) }
    : { description: '', totalAmount: '', totalInstallments: '', currency: 'GTQ', startDate: todayISO() })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const title = plan ? 'Editar cuotas' : 'Nueva compra en cuotas'
  const per = Number(f.totalAmount) && Number(f.totalInstallments) ? Number(f.totalAmount) / Number(f.totalInstallments) : 0

  const save = async () => {
    setError(null)
    const body = {
      description: f.description.trim(), totalAmount: Number(f.totalAmount), totalInstallments: Number(f.totalInstallments),
      currency: f.currency, startDate: f.startDate,
    }
    setBusy(true)
    try {
      if (plan) {
        // Solo lo que cambió: así no se recalcula el monto por cuota sin necesidad.
        const before = { ...plan, startDate: dayOf(plan.startDate) }
        const changes = Object.fromEntries(Object.entries(body).filter(([k, v]) => v !== before[k as keyof typeof body]))
        if (Object.keys(changes).length === 0) return onClose()
        await api.patch(`/credit-cards/installments/${plan._id}`, changes)
      } else {
        await api.post(`/credit-cards/${cardId}/installments`, body)
      }
      await refresh()
      toast(plan ? 'Cambios guardados.' : 'Cuotas agregadas.')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <h2 className="title-sm">{title}</h2>
      <div className="field"><label htmlFor="i-desc">¿Qué compraste?</label><input id="i-desc" className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Celular" /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="i-total">Total</label><input id="i-total" className="input num" inputMode="decimal" value={f.totalAmount} onChange={(e) => setF({ ...f, totalAmount: e.target.value })} /></div>
        <div className="field"><label htmlFor="i-n">Cuotas</label><input id="i-n" className="input num" inputMode="numeric" value={f.totalInstallments} onChange={(e) => setF({ ...f, totalInstallments: e.target.value })} placeholder="12" /></div>
      </div>
      <div className="grid2">
        <div className="field">
          <label htmlFor="i-cur">Moneda</label>
          <select id="i-cur" className="input" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option value="GTQ">Quetzales</option><option value="USD">Dólares</option></select>
        </div>
        <div className="field"><label htmlFor="i-start">Fecha de compra</label><input id="i-start" className="input" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></div>
      </div>
      {per > 0 && <p className="muted">Serían {money(per, f.currency as 'GTQ' | 'USD')} al mes.</p>}
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
    </Sheet>
  )
}
