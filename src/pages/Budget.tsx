import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { IconBack, IconCheck, IconChevron, IconEdit } from '../components/Icons'
import { PaymentPicker } from '../components/Movement'
import { Sheet } from '../components/Sheet'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { budgetPayload } from '../lib/budget'
import { MONTHS, localParts, money } from '../lib/format'
import { useBudget, useBudgets, useCards, useCategoryMap, useRefreshMoney, useSummary } from '../lib/queries'
import type { Budget as BudgetT, PaymentMethod, SummaryLine, SummarySection } from '../lib/types'

export default function Budget() {
  const today = localParts()
  const [ym, setYm] = useState({ y: today.y, m: today.m })
  const budgets = useBudgets()
  const current = budgets.data?.find((b) => b.year === ym.y && b.month === ym.m)
  const summary = useSummary(current?._id)
  const budget = useBudget(current?._id)
  const [picked, setPicked] = useState<{ id?: string; tab: number } | null>(null)
  const isThisMonth = ym.y === today.y && ym.m === today.m
  const tab = picked && picked.id === current?._id ? picked.tab : current?.type === 'bi-weekly' && isThisMonth && today.d > 15 ? 1 : 0
  const setTab = (t: number) => setPicked({ id: current?._id, tab: t })
  const [paying, setPaying] = useState<{ line: SummaryLine; section: SummarySection } | null>(null)
  const [editingMoney, setEditingMoney] = useState<number | null>(null)
  const cats = useCategoryMap()
  const refresh = useRefreshMoney()
  const toast = useToast()
  const navigate = useNavigate()

  const move = (delta: number) => {
    const d = new Date(Date.UTC(ym.y, ym.m - 1 + delta, 1))
    setYm({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 })
  }

  const copyPrevious = async () => {
    const source = budgets.data?.find((b) => b.year * 12 + b.month < ym.y * 12 + ym.m)
    if (!source) return navigate(`/presupuesto/editar?mes=${ym.m}&anio=${ym.y}`)
    try {
      await api.post('/budgets/copy', { sourceBudgetId: source._id, targetMonth: ym.m, targetYear: ym.y })
      await refresh()
      toast(`Copiado de ${MONTHS[source.month - 1]}. Ajustá lo que cambie.`)
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  const unpay = async (line: SummaryLine) => {
    if (!current) return
    if (!window.confirm(`¿Desmarcar "${line.name}"? Se borra el gasto que se registró al pagarlo.`)) return
    try {
      await api.post(`/budgets/${current._id}/expenses/${line._id}/unpay`)
      await refresh()
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  const s = summary.data
  const section = s?.sections[Math.min(tab, (s?.sections.length || 1) - 1)]
  const base = section ? Math.max(section.income, 1) : 1
  const w = (v: number) => `${Math.max(0, Math.min(100, (v / base) * 100))}%`

  return (
    <main className="screen">
      <div className="topbar">
        <button className="icon-btn" aria-label="Mes anterior" onClick={() => move(-1)}><IconBack /></button>
        <h1 className="title" style={{ fontSize: 22, textAlign: 'center', flex: 1, textTransform: 'capitalize' }}>
          {MONTHS[ym.m - 1]}{ym.y !== today.y ? ` ${ym.y}` : ''}
        </h1>
        <button className="icon-btn" aria-label="Mes siguiente" onClick={() => move(1)}><IconChevron /></button>
      </div>

      {(budgets.isLoading || (current && summary.isLoading)) && <Loading />}
      {budgets.isError && <ErrorState error={budgets.error} retry={budgets.refetch} />}
      {summary.isError && <ErrorState error={summary.error} retry={summary.refetch} />}

      {budgets.data && !current && (
        <div className="card empty">
          <span>No tenés presupuesto para {MONTHS[ym.m - 1]}.</span>
          <button className="btn primary" onClick={copyPrevious}>Copiar del mes anterior</button>
          <Link className="btn ghost" to={`/presupuesto/editar?mes=${ym.m}&anio=${ym.y}`}>Crear desde cero</Link>
        </div>
      )}

      {s && section && (
        <>
          {s.sections.length > 1 && (
            <div className="seg" role="group" aria-label="Quincena">
              {s.sections.map((sec, i) => (
                <button key={sec._id} aria-pressed={tab === i} onClick={() => setTab(i)}>{s.type === 'bi-weekly' ? (i === 0 ? '1 – 15' : `16 – fin`) : sec.title}</button>
              ))}
            </div>
          )}

          <div className="grid2">
            <button className="card" onClick={() => setEditingMoney(tab)} style={{ border: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="muted" style={{ fontSize: 12, display: 'flex', gap: 4, alignItems: 'center' }}>Te entra <IconEdit size={13} /></span>
              <span className="num good" style={{ fontSize: 20, fontWeight: 800 }}>{money(section.income, 'GTQ', { decimals: false })}</span>
              {section.incomeReceived > 0 && <span className="muted" style={{ fontSize: 11 }}>Recibido {money(section.incomeReceived, 'GTQ', { decimals: false })}</span>}
            </button>
            <button className="card" onClick={() => setEditingMoney(tab)} style={{ border: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="muted" style={{ fontSize: 12, display: 'flex', gap: 4, alignItems: 'center' }}>Vas a ahorrar <IconEdit size={13} /></span>
              <span className="num" style={{ fontSize: 20, fontWeight: 800 }}>{money(section.savings, 'GTQ', { decimals: false })}</span>
            </button>
          </div>

          <div className="card stack">
            <div className="row-between" style={{ alignItems: 'baseline' }}>
              <span className="muted" style={{ fontSize: 13 }}>{section.freeToSpend >= 0 ? 'Libre para gastar' : 'Te pasaste por'}</span>
              <span className={`num ${section.freeToSpend >= 0 ? 'accent' : 'warn'}`} style={{ fontSize: 26, fontWeight: 800 }}>{money(Math.abs(section.freeToSpend))}</span>
            </div>
            <div className="bar" style={{ height: 12, borderRadius: 6 }} aria-hidden="true">
              <span style={{ width: w(section.spent), background: 'var(--accent)', borderRadius: 0 }} />
              <span style={{ width: w(section.unbudgeted), background: '#E8590C', borderRadius: 0 }} />
              <span style={{ width: w(section.savings), background: '#9AA9F5', borderRadius: 0 }} />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12 }} className="muted">
              <span><span style={{ color: 'var(--accent)' }}>●</span> Gastado {money(section.spent, 'GTQ', { decimals: false })}</span>
              <span><span style={{ color: '#E8590C' }}>●</span> Fuera del plan {money(section.unbudgeted, 'GTQ', { decimals: false })}</span>
              <span><span style={{ color: '#9AA9F5' }}>●</span> Ahorro {money(section.savings, 'GTQ', { decimals: false })}</span>
            </div>
          </div>

          <div className="card tight">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 70px 70px 28px', gap: 8, padding: '10px 0', fontSize: 11, fontWeight: 700, borderBottom: '1px solid var(--line-soft)' }} className="muted">
              <span>RENGLÓN</span><span style={{ textAlign: 'right' }}>PLAN</span><span style={{ textAlign: 'right' }}>REAL</span><span />
            </div>
            {section.lines.length === 0 && <p className="empty">Este presupuesto no tiene renglones todavía.</p>}
            {section.lines.map((l) => {
              const over = l.spent > l.planned
              const note = l.isPaid ? (over ? `Pagado · +${money(l.spent - l.planned, 'GTQ', { decimals: false })}` : l.spent < l.planned ? `Pagado · sobró ${money(l.planned - l.spent, 'GTQ', { decimals: false })}` : 'Pagado')
                : over ? `+${money(l.spent - l.planned, 'GTQ', { decimals: false })} de más` : `Quedan ${money(l.remaining, 'GTQ', { decimals: false })}`
              return (
                <div key={l._id} style={{ display: 'grid', gridTemplateColumns: '1fr 70px 70px 28px', gap: 8, alignItems: 'center', minHeight: 56, borderBottom: '1px solid var(--line-soft)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                    <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.category ? `${cats(l.category).icon} ` : ''}{l.name}</span>
                    <span style={{ fontSize: 11, fontWeight: 600 }} className={over ? 'warn' : 'muted'}>{note}</span>
                  </div>
                  <span className="num muted" style={{ textAlign: 'right', fontSize: 14 }}>{money(l.planned, 'GTQ', { decimals: false })}</span>
                  <span className={`num ${over ? 'warn' : ''}`} style={{ textAlign: 'right', fontSize: 14, fontWeight: 800 }}>{money(l.spent, 'GTQ', { decimals: false })}</span>
                  <button className="check" aria-pressed={l.isPaid} aria-label={l.isPaid ? `Desmarcar ${l.name}` : `Marcar ${l.name} como pagado`}
                    onClick={() => (l.isPaid ? unpay(l) : setPaying({ line: l, section }))}>
                    <span>{l.isPaid && <span style={{ color: '#fff', display: 'flex' }}><IconCheck size={14} stroke={3.5} /></span>}</span>
                  </button>
                </div>
              )
            })}
          </div>

          {section.unbudgetedByCategory.length > 0 && (
            <div className="card stack" style={{ gap: 6 }}>
              <div className="row-between"><span style={{ fontWeight: 800 }}>Fuera del plan</span><span className="num warn" style={{ fontWeight: 800 }}>{money(section.unbudgeted)}</span></div>
              {section.unbudgetedByCategory.map((u) => (
                <div key={u.category} className="row-between muted" style={{ fontSize: 14 }}>
                  <span>{cats(u.category).icon} {cats(u.category).name}</span>
                  <span className="num">{money(u.amount)}</span>
                </div>
              ))}
            </div>
          )}

          <Link to={`/presupuesto/editar/${current!._id}`} className="btn big" style={{ color: 'var(--accent)' }}>Editar renglones</Link>
        </>
      )}

      {paying && current && (
        <PayLineSheet budgetId={current._id} line={paying.line} section={paying.section} onClose={() => setPaying(null)} />
      )}
      {editingMoney !== null && budget.data && (
        <MoneySheet budget={budget.data} index={editingMoney} onClose={() => setEditingMoney(null)} />
      )}
    </main>
  )
}

/** Marcar pagado con el monto real: muestra cómo cambia lo libre antes de guardar. */
function PayLineSheet({ budgetId, line, section, onClose }: { budgetId: string; line: SummaryLine; section: SummarySection; onClose: () => void }) {
  const cats = useCategoryMap()
  const { data: cards = [] } = useCards()
  const refresh = useRefreshMoney()
  const toast = useToast()
  const pending = Math.max(0, line.planned - line.spent)
  const [amount, setAmount] = useState(String(pending || line.planned))
  const [method, setMethod] = useState<PaymentMethod>('debit')
  const [card, setCard] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const value = Number(amount.replace(/,/g, '')) || 0
  const before = Math.max(line.planned, line.spent)
  const after = line.spent + value
  const freeAfter = section.freeToSpend - (after - before)
  const diff = after - line.planned

  const save = async () => {
    setError(null)
    if (method === 'credit_card' && !card) return setError('Elegí con qué tarjeta pagaste.')
    setBusy(true)
    try {
      await api.post(`/budgets/${budgetId}/expenses/${line._id}/pay`, {
        paymentMethod: method,
        ...(card ? { card } : {}),
        ...(value > 0 ? { amount: value } : {}),
      })
      await refresh()
      toast(`${line.name} marcado como pagado.`)
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const fx = diff > 0
    ? { title: `Te pasaste ${money(diff)}: se resta de lo libre`, bg: 'var(--warn-soft)', ink: 'var(--warn)' }
    : diff < 0
      ? { title: `Te sobraron ${money(-diff)}: vuelven a lo libre`, bg: 'var(--good-soft)', ink: 'var(--good)' }
      : { title: 'Justo lo planeado: lo libre no cambia', bg: 'var(--accent-soft)', ink: 'var(--accent)' }

  return (
    <Sheet title={`Marcar ${line.name} como pagado`} onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="emoji" style={{ background: 'var(--surface-2)', width: 44, height: 44 }} aria-hidden="true">{cats(line.category).icon}</span>
        <div className="row-main">
          <h2 style={{ fontSize: 18, fontWeight: 800 }}>{line.name}</h2>
          <span className="muted" style={{ fontSize: 13 }}>Planeado <strong className="num" style={{ color: 'var(--ink)' }}>{money(line.planned)}</strong>{line.spent > 0 ? ` · ya llevás ${money(line.spent)}` : ''}</span>
        </div>
      </div>
      <div className="field">
        <label htmlFor="pay-amount">¿Cuánto pagaste?</label>
        <input id="pay-amount" className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ fontSize: 22, fontWeight: 800, height: 60 }} />
      </div>
      <PaymentPicker method={method} card={card} cards={cards} onChange={(m, c) => { setMethod(m); setCard(c) }} label="¿Con qué?" />
      <div style={{ background: fx.bg, borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }} aria-live="polite">
        <span style={{ fontSize: 13, fontWeight: 700, color: fx.ink }}>{fx.title}</span>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 13 }}>Libre para gastar</span>
          <span className="num muted" style={{ fontSize: 14, textDecoration: 'line-through' }}>{money(section.freeToSpend)}</span>
          <span className="num" style={{ fontSize: 20, fontWeight: 800, color: fx.ink }}>{money(freeAfter)}</span>
        </div>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Marcar pagado'}</button>
    </Sheet>
  )
}

/** Cuánto entra y cuánto se ahorra en una sección (quincena o mes). */
function MoneySheet({ budget, index, onClose }: { budget: BudgetT; index: number; onClose: () => void }) {
  const sec = budget.sections[index]
  const [income, setIncome] = useState(String(sec.income || ''))
  const [savings, setSavings] = useState(String(sec.savings || ''))
  const [error, setError] = useState<string | null>(null)
  const refresh = useRefreshMoney()
  const toast = useToast()

  const save = async () => {
    const sections = budget.sections.map((s, i) => (i === index ? { ...s, income: Number(income) || 0, savings: Number(savings) || 0 } : s))
    try {
      await api.put(`/budgets/${budget._id}`, budgetPayload({ ...budget, sections }))
      await refresh()
      toast('Listo, ya recalculé lo libre.')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Sheet title={sec.title} onClose={onClose}>
      <h2 className="title-sm">{sec.title}</h2>
      <div className="field">
        <label htmlFor="income">¿Cuánto te entra?</label>
        <input id="income" className="input num" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="0" />
      </div>
      <div className="field">
        <label htmlFor="savings">¿Cuánto vas a ahorrar?</label>
        <input id="savings" className="input num" inputMode="decimal" value={savings} onChange={(e) => setSavings(e.target.value)} placeholder="0" />
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save}>Guardar</button>
    </Sheet>
  )
}
