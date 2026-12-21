import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { IconPlus, IconTrash } from '../components/Icons'
import { Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { budgetPayload, emptySections } from '../lib/budget'
import { MONTHS, localParts } from '../lib/format'
import { useBudget, useCategories, useRefreshMoney } from '../lib/queries'
import type { Budget, BudgetSection } from '../lib/types'

/** Lo escrito en un campo de monto, sin comas. Se convierte a número al guardar. */
const raw = (v: string) => v.replace(/[^\d.]/g, '') as unknown as number

export default function BudgetEdit() {
  const { id } = useParams()
  const existing = useBudget(id)
  if (id && existing.isLoading) return <Loading />
  return <Editor key={id || 'nuevo'} b={existing.data} />
}

function Editor({ b }: { b?: Budget }) {
  const [params] = useSearchParams()
  const today = localParts()
  const month = Number(params.get('mes')) || today.m
  const year = Number(params.get('anio')) || today.y
  const { data: categories = [] } = useCategories()
  const navigate = useNavigate()
  const refresh = useRefreshMoney()
  const toast = useToast()

  const [type, setType] = useState<'monthly' | 'bi-weekly'>(b?.type || 'bi-weekly')
  const [sections, setSections] = useState<BudgetSection[]>(
    b ? b.sections.map((s) => ({ ...s, expenses: s.expenses.map((e) => ({ ...e })) })) : emptySections('bi-weekly'),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const m = b ? b.month : month
  const y = b ? b.year : year

  const update = (i: number, patch: Partial<BudgetSection>) => setSections((all) => all.map((s, k) => (k === i ? { ...s, ...patch } : s)))
  const updateLine = (i: number, j: number, patch: Record<string, unknown>) =>
    update(i, { expenses: sections[i].expenses.map((e, k) => (k === j ? { ...e, ...patch } : e)) })

  const changeType = (t: 'monthly' | 'bi-weekly') => {
    setType(t)
    setSections(emptySections(t))
  }

  const save = async () => {
    setError(null)
    const clean = sections.map((s) => ({ ...s, expenses: s.expenses.filter((e) => e.name.trim()) }))
    setBusy(true)
    try {
      const payload = budgetPayload({ month: m, year: y, type, sections: clean, currency: b?.currency })
      if (b) await api.put(`/budgets/${b._id}`, payload)
      else await api.post('/budgets', payload)
      await refresh()
      toast('Presupuesto guardado.')
      navigate('/presupuesto')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!b || !window.confirm(`¿Borrar el presupuesto de ${MONTHS[m - 1]}? No se puede deshacer.`)) return
    try {
      await api.del(`/budgets/${b._id}`)
      await refresh()
      navigate('/presupuesto')
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const expenseCats = categories.filter((c) => c.type === 'expense')

  return (
    <main className="app screen full">
      <div className="topbar">
        <h1 className="title" style={{ fontSize: 22, textTransform: 'capitalize' }}>{b ? 'Editar' : 'Nuevo'} · {MONTHS[m - 1]}</h1>
        <button className="btn ghost" onClick={() => navigate(-1)}>Cancelar</button>
      </div>

      {!b && (
        <div className="seg" role="group" aria-label="Tipo de presupuesto">
          <button aria-pressed={type === 'bi-weekly'} onClick={() => changeType('bi-weekly')}>Por quincena</button>
          <button aria-pressed={type === 'monthly'} onClick={() => changeType('monthly')}>Mensual</button>
        </div>
      )}

      {sections.map((s, i) => (
        <section key={s._id || i} className="card stack" aria-label={s.title}>
          <input className="input" aria-label="Nombre de la sección" value={s.title} onChange={(e) => update(i, { title: e.target.value })} style={{ fontWeight: 800, background: 'var(--surface-2)' }} />
          <div className="grid2">
            <div className="field">
              <label htmlFor={`inc-${i}`}>Te entra</label>
              <input id={`inc-${i}`} className="input num" inputMode="decimal" value={s.income || ''} placeholder="0" onChange={(e) => update(i, { income: raw(e.target.value) })} />
            </div>
            <div className="field">
              <label htmlFor={`sav-${i}`}>Ahorro</label>
              <input id={`sav-${i}`} className="input num" inputMode="decimal" value={s.savings || ''} placeholder="0" onChange={(e) => update(i, { savings: raw(e.target.value) })} />
            </div>
          </div>

          <span className="label">Renglones</span>
          {s.expenses.map((e, j) => (
            <div key={e._id || j} style={{ display: 'grid', gridTemplateColumns: '1fr 90px 44px', gap: 6, alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                <input className="input" aria-label="Nombre del renglón" placeholder="Renta" value={e.name} onChange={(ev) => updateLine(i, j, { name: ev.target.value })} style={{ height: 44 }} />
                <select className="input" aria-label="Categoría" value={expenseCats.some((c) => c.key === e.category) ? e.category : ''} onChange={(ev) => updateLine(i, j, { category: ev.target.value || 'General' })} style={{ height: 40, fontSize: 14 }}>
                  <option value="">Sin categoría</option>
                  {expenseCats.filter((c) => !c.hidden || c.key === e.category).map((c) => <option key={c.key} value={c.key}>{c.icon} {c.name}</option>)}
                </select>
              </div>
              <input className="input num" aria-label="Monto planeado" inputMode="decimal" placeholder="0" value={e.amount || ''} onChange={(ev) => updateLine(i, j, { amount: raw(ev.target.value) })} style={{ height: 44, alignSelf: 'start' }} />
              <button className="icon-btn" aria-label={`Quitar ${e.name || 'renglón'}`} onClick={() => update(i, { expenses: s.expenses.filter((_, k) => k !== j) })} style={{ alignSelf: 'start', color: 'var(--warn)' }}><IconTrash size={18} /></button>
            </div>
          ))}
          <button className="btn sm" onClick={() => update(i, { expenses: [...s.expenses, { name: '', amount: 0, category: 'General' }] })} style={{ alignSelf: 'flex-start', color: 'var(--accent)', background: 'var(--accent-soft)' }}>
            <IconPlus size={16} stroke={3} />Agregar renglón
          </button>
        </section>
      ))}

      <p className="muted" style={{ fontSize: 13 }}>La categoría es solo para ordenar: tus gastos no cambian el presupuesto.</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar presupuesto'}</button>
      {b && <button className="btn danger big" onClick={remove}>Borrar presupuesto</button>}
    </main>
  )
}
