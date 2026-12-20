import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { IconBack, IconChevron, IconEdit, IconShare } from '../components/Icons'
import { BudgetItemRow } from '../components/BudgetItem'
import { Sheet } from '../components/Sheet'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { budgetPayload, currentSectionIndex, sectionMath, useTogglePaid } from '../lib/budget'
import { MONTHS, localParts, money } from '../lib/format'
import { useBudgets, useRefreshMoney } from '../lib/queries'
import { buildBudgetImage, shareFile } from '../lib/shareBudget'
import type { Budget as BudgetT } from '../lib/types'

export default function Budget() {
  const today = localParts()
  const [ym, setYm] = useState({ y: today.y, m: today.m })
  const budgets = useBudgets()
  const current = budgets.data?.find((b) => b.year === ym.y && b.month === ym.m)
  const [picked, setPicked] = useState<{ id?: string; tab: number } | null>(null)
  const isThisMonth = ym.y === today.y && ym.m === today.m
  const tab = current
    ? picked && picked.id === current._id ? picked.tab : isThisMonth ? currentSectionIndex(current, today.d) : 0
    : 0
  const setTab = (t: number) => setPicked({ id: current?._id, tab: t })
  const [editingMoney, setEditingMoney] = useState<number | null>(null)
  const [sharing, setSharing] = useState(false)
  const [image, setImage] = useState<{ file: File; url: string } | null>(null)
  const refresh = useRefreshMoney()
  const toast = useToast()
  const togglePaid = useTogglePaid(toast)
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

  const share = async () => {
    if (!current) return
    setSharing(true)
    let file: File | null = null
    try {
      file = await buildBudgetImage(current)
      await shareFile(file)
    } catch (e) {
      const name = (e as Error)?.name
      // Safari a veces pide otro toque para compartir: mostramos la imagen con su botón.
      if (name === 'NotAllowedError' && file) setImage({ file, url: URL.createObjectURL(file) })
      else if (name !== 'AbortError') toast(errorMessage(e))
    } finally {
      setSharing(false)
    }
  }
  const closeImage = () => {
    if (image) URL.revokeObjectURL(image.url)
    setImage(null)
  }

  const section = current?.sections[Math.min(tab, current.sections.length - 1)]
  const math = section ? sectionMath(section) : null

  return (
    <main className="screen">
      <div className="topbar">
        <button className="icon-btn" aria-label="Mes anterior" onClick={() => move(-1)}><IconBack /></button>
        <h1 className="title" style={{ fontSize: 22, textAlign: 'center', flex: 1, textTransform: 'capitalize' }}>
          {MONTHS[ym.m - 1]}{ym.y !== today.y ? ` ${ym.y}` : ''}
        </h1>
        <button className="icon-btn" aria-label="Mes siguiente" onClick={() => move(1)}><IconChevron /></button>
      </div>

      {budgets.isLoading && <Loading />}
      {budgets.isError && <ErrorState error={budgets.error} retry={budgets.refetch} />}

      {budgets.data && !current && (
        <div className="card empty">
          <span>No tenés presupuesto para {MONTHS[ym.m - 1]}.</span>
          <button className="btn primary" onClick={copyPrevious}>Copiar del mes anterior</button>
          <Link className="btn ghost" to={`/presupuesto/editar?mes=${ym.m}&anio=${ym.y}`}>Crear desde cero</Link>
        </div>
      )}

      {current && section && math && (
        <>
          {current.sections.length > 1 && (
            <div className="seg" role="group" aria-label="Quincena">
              {current.sections.map((sec, i) => (
                <button key={sec._id || i} aria-pressed={tab === i} onClick={() => setTab(i)}>
                  {current.type === 'bi-weekly' ? (i === 0 ? '1 – 15' : '16 – fin') : sec.title}
                </button>
              ))}
            </div>
          )}

          <section className="card stack" aria-label={`Resumen de ${section.title}`}>
            <div className="row-between" style={{ alignItems: 'baseline' }}>
              <span className="muted" style={{ fontSize: 13, fontWeight: 700 }}>Pisto para gastar</span>
              <span className={`num ${math.toSpend >= 0 ? 'accent' : 'warn'}`} style={{ fontSize: 28, fontWeight: 800 }}>{money(math.toSpend)}</span>
            </div>
            <div className="sum-lines">
              <button onClick={() => setEditingMoney(tab)} aria-label={`Te entra ${money(math.income)}. Tocá para cambiarlo`}>
                <span>Te entra <IconEdit size={13} /></span><span className="num good">{money(math.income)}</span>
              </button>
              <div><span>Gastos del presupuesto</span><span className="num warn">− {money(math.planned)}</span></div>
              <div className="sub"><span>Te queda</span><span className="num">{money(math.remaining)}</span></div>
              <button onClick={() => setEditingMoney(tab)} aria-label={`Ahorro ${money(math.savings)}. Tocá para cambiarlo`}>
                <span>Ahorro <IconEdit size={13} /></span><span className="num">− {money(math.savings)}</span>
              </button>
            </div>
          </section>

          <section className="card tight" aria-labelledby="items-title">
            <div className="row-between" style={{ padding: '12px 0 8px' }}>
              <h2 id="items-title" style={{ fontSize: 15, fontWeight: 800 }}>Gastos del presupuesto</h2>
              <span className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                {math.paidCount} de {section.expenses.length} pagados
              </span>
            </div>
            {section.expenses.length === 0 && <p className="empty">Este presupuesto no tiene gastos todavía.</p>}
            {section.expenses.map((e, i) => (
              <BudgetItemRow key={e._id || i} item={e} onToggle={() => e._id && togglePaid(current._id, e._id)} />
            ))}
            {math.pendingCount > 0 && (
              <div className="row-between muted" style={{ padding: '10px 0', fontSize: 13, fontWeight: 700 }}>
                <span>Falta pagar</span><span className="num">{money(math.pendingTotal)}</span>
              </div>
            )}
          </section>

          <div className="grid2">
            <button className="btn big" onClick={share} disabled={sharing} style={{ color: 'var(--accent)', background: 'var(--accent-soft)' }}>
              <IconShare size={18} />{sharing ? 'Armando…' : 'Compartir'}
            </button>
            <Link to={`/presupuesto/editar/${current._id}`} className="btn big" style={{ color: 'var(--accent)' }}><IconEdit size={18} />Editar</Link>
          </div>
        </>
      )}

      {image && (
        <Sheet title="Imagen del presupuesto" onClose={closeImage}>
          <img src={image.url} alt="Imagen del presupuesto" style={{ width: '100%', borderRadius: 12, border: '1px solid var(--line)' }} />
          <button className="btn primary big" onClick={() => shareFile(image.file).then(closeImage).catch(() => {})}><IconShare size={18} />Compartir imagen</button>
        </Sheet>
      )}

      {editingMoney !== null && current && (
        <MoneySheet budget={current} index={editingMoney} onClose={() => setEditingMoney(null)} />
      )}
    </main>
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
  const preview = sectionMath({ ...sec, income: Number(income) || 0, savings: Number(savings) || 0 })

  const save = async () => {
    const sections = budget.sections.map((s, i) => (i === index ? { ...s, income: Number(income) || 0, savings: Number(savings) || 0 } : s))
    try {
      await api.put(`/budgets/${budget._id}`, budgetPayload({ ...budget, sections }))
      await refresh()
      toast('Listo.')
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
      <p className="muted" style={{ fontSize: 14 }} aria-live="polite">
        Pisto para gastar: <strong className="num" style={{ color: 'var(--ink)' }}>{money(preview.toSpend)}</strong>
      </p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save}>Guardar</button>
    </Sheet>
  )
}
