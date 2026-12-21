import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { IconBack, IconPlus, IconTrash } from '../components/Icons'
import { Sheet } from '../components/Sheet'
import { ErrorState, Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { keys, useCategories } from '../lib/queries'
import type { Category } from '../lib/types'

type Kind = Category['type']

/** Categorías del usuario: crear, editar, eliminar y restaurar. */
export default function Categories() {
  const navigate = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()
  const q = useCategories()
  const [kind, setKind] = useState<Kind>('expense')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const close = useCallback(() => setEditing(null), [])

  if (q.isLoading) return <Loading />
  if (q.isError) return <main className="screen"><ErrorState error={q.error} retry={q.refetch} /></main>

  const all = (q.data || []).filter((c) => c.type === kind)
  const active = all.filter((c) => !c.hidden)
  const removed = all.filter((c) => c.hidden)

  const run = async (c: Category, action: () => Promise<unknown>, done: string) => {
    if (busy) return
    setBusy(c.key)
    try {
      await action()
      await qc.invalidateQueries({ queryKey: keys.categories })
      toast(done)
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }
  const remove = (c: Category) => {
    // Las de fábrica siempre se pueden restaurar; una propia sin uso se borra del todo.
    if (!c.isDefault && !window.confirm(`¿Eliminar "${c.name}"? Los movimientos que ya tiene no cambian.`)) return
    run(c, () => api.del(`/categories/${c.key}`), `"${c.name}" eliminada.`)
  }

  return (
    <main className="screen full">
      <div className="topbar">
        <button className="icon-btn" aria-label="Atrás" onClick={() => navigate(-1)}><IconBack /></button>
        <h1 className="title-sm" style={{ flex: 1 }}>Categorías</h1>
        <button className="btn sm" onClick={() => setEditing('new')} style={{ color: 'var(--accent)' }}><IconPlus size={14} stroke={3} />Nueva</button>
      </div>

      <div className="seg">
        <button aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>Gastos</button>
        <button aria-pressed={kind === 'income'} onClick={() => setKind('income')}>Ingresos</button>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>Tocá una para cambiarle el nombre o el emoji. Si eliminás una, tus movimientos viejos no cambian.</p>

      <div className="card tight">
        {active.length === 0 && <p className="empty">No tenés categorías aquí. Lo que registrés cae en Otros.</p>}
        {active.map((c) => (
          <div key={c.key} className="list-row">
            <button onClick={() => setEditing(c)} aria-label={`Editar ${c.name}`} style={{ flex: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 12, border: 0, padding: 0, background: 'none', textAlign: 'left' }}>
              <span className="emoji" style={{ background: 'var(--surface-2)' }} aria-hidden="true">{c.icon}</span>
              <span className="row-main"><span>{c.name}</span></span>
            </button>
            {c.key === 'otros'
              ? <span className="muted" style={{ fontSize: 12 }}>Siempre activa</span>
              : <button className="icon-btn" aria-label={`Eliminar ${c.name}`} disabled={busy === c.key} onClick={() => remove(c)} style={{ color: 'var(--warn)' }}><IconTrash size={18} /></button>}
          </div>
        ))}
      </div>

      {removed.length > 0 && (
        <>
          <h2 className="section-title">Eliminadas</h2>
          <div className="card tight">
            {removed.map((c) => (
              <div key={c.key} className="list-row">
                <span className="emoji" style={{ background: 'var(--surface-2)', opacity: 0.55 }} aria-hidden="true">{c.icon}</span>
                <span className="row-main muted"><span>{c.name}</span></span>
                <button className="btn sm" aria-label={`Restaurar ${c.name}`} disabled={busy === c.key} onClick={() => run(c, () => api.post(`/categories/${c.key}/restore`), `"${c.name}" restaurada.`)} style={{ color: 'var(--accent)', background: 'var(--accent-soft)' }}>Restaurar</button>
              </div>
            ))}
          </div>
        </>
      )}

      {editing && <CategorySheet category={editing === 'new' ? null : editing} kind={kind} onClose={close} />}
    </main>
  )
}

function CategorySheet({ category, kind, onClose }: { category: Category | null; kind: Kind; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [name, setName] = useState(category?.name || '')
  const [icon, setIcon] = useState(category?.icon || '')
  const [words, setWords] = useState((category?.keywords || []).join(', '))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const title = category ? 'Editar categoría' : kind === 'income' ? 'Nueva categoría de ingreso' : 'Nueva categoría de gasto'

  const save = async () => {
    if (!name.trim()) return setError('Escribí un nombre.')
    setError(null)
    setBusy(true)
    const body = {
      name: name.trim(),
      icon: icon.trim() || '🏷️',
      keywords: words.split(',').map((w) => w.trim()).filter(Boolean),
    }
    try {
      if (category) await api.patch(`/categories/${category.key}`, body)
      else await api.post('/categories', { ...body, type: kind })
      await qc.invalidateQueries({ queryKey: keys.categories })
      toast(category ? 'Categoría actualizada.' : 'Categoría creada.')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <h2 className="title-sm">{title}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', gap: 10 }}>
        <div className="field"><label htmlFor="c-icon">Emoji</label><input id="c-icon" className="input" value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="⚽" autoComplete="off" style={{ textAlign: 'center', fontSize: 22, padding: 0 }} /></div>
        <div className="field"><label htmlFor="c-name">Nombre</label><input id="c-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Fútbol" autoComplete="off" /></div>
      </div>
      {category?.key !== 'otros' && (
        <div className="field">
          <label htmlFor="c-words">Palabras para reconocerla (opcional)</label>
          <textarea id="c-words" className="input" rows={3} value={words} onChange={(e) => setWords(e.target.value)} placeholder="cancha, tacos, camisola" style={{ height: 'auto', padding: 12, resize: 'none' }} />
          <span className="muted" style={{ fontSize: 13 }}>Separadas por coma. Si decís o escribís una, la app elige esta categoría sola.</span>
        </div>
      )}
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
    </Sheet>
  )
}
