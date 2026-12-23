import { useState } from 'react'
import { api, errorMessage } from '../lib/api'
import { METHOD_LABEL, SOURCE_LABEL, dayOf, money, shortDate } from '../lib/format'
import { useCards, useCategories, useCategoryMap, useRefreshMoney } from '../lib/queries'
import type { CreditCard, Movement, PaymentMethod } from '../lib/types'
import { MiniCard } from './CreditCardView'
import { Sheet } from './Sheet'
import { SwipeAction } from './Swipe'
import { useToast } from './Toast'

const tint = (color: string) => `color-mix(in srgb, ${color} 18%, var(--surface))`

/** Gasto con tarjeta que todavía se debe: se puede marcar pagado (baja la deuda de la tarjeta). */
export const owedOnCard = (m: Movement) => m.type === 'expense' && (m.paymentMethod || 'credit_card') === 'credit_card' && Boolean(m.card) && !m.isPaid

/** Marcar pagado / no pagado un gasto con tarjeta, como en la app vieja. */
export function useCardPayment() {
  const refresh = useRefreshMoney()
  const toast = useToast()
  return {
    pay: async (m: Movement, cardName?: string, ask = true) => {
      const what = m.merchant || m.description
      if (ask && !window.confirm(`¿Marcar "${what}" como pagado?${cardName ? ` Se descuenta de lo que debés en ${cardName}.` : ''}`)) return false
      try {
        await api.post(`/credit-cards/transactions/${m._id}/pay`)
        await refresh()
        toast(`${what} pagado.`)
        return true
      } catch (e) {
        toast(errorMessage(e))
        return false
      }
    },
    unpay: async (m: Movement) => {
      try {
        await api.patch(`/movements/${m._id}`, { isPaid: false })
        await refresh()
        toast('Vuelve a contar en la tarjeta.')
        return true
      } catch (e) {
        toast(errorMessage(e))
        return false
      }
    },
  }
}

export function MovementRow({ m, cards, onOpen, byCard }: { m: Movement; cards?: CreditCard[]; onOpen: () => void; /** Lista agrupada por tarjeta: muestra la fecha en vez de la tarjeta. */ byCard?: boolean }) {
  const cat = useCategoryMap()(m.category)
  const { pay } = useCardPayment()
  const card = m.card ? cards?.find((c) => c._id === m.card) : null
  const method = card ? `${card.name}${m.type === 'expense' ? (m.isPaid ? ' · pagado' : ' · pendiente') : ''}` : METHOD_LABEL[m.paymentMethod || 'credit_card']
  const meta = [m.status === 'review' ? 'Por revisar' : cat.name, byCard ? shortDate(m.date) : method, m.source && !byCard ? SOURCE_LABEL[m.source] : null].filter(Boolean).join(' · ')
  const income = m.type === 'income'
  return (
    <SwipeAction label="Pagar" onAction={owedOnCard(m) ? () => void pay(m, card?.name) : undefined}>
      <button className="list-row" onClick={onOpen}>
        <span className="emoji" style={{ background: tint(cat.color) }} aria-hidden="true">{cat.icon}</span>
        <span className="row-main">
          <span>{m.merchant || m.description}</span>
          <span className="row-sub" style={m.status === 'review' ? { color: 'var(--warn)', fontWeight: 700 } : undefined}>{meta}</span>
        </span>
        <span className={`amount${income ? ' good' : ''}`} style={card && m.isPaid && !income ? { color: 'var(--muted)' } : undefined}>
          {money(income ? m.amount : -m.amount, m.currency, { sign: income })}
        </span>
      </button>
    </SwipeAction>
  )
}

/** Ver, corregir, confirmar o borrar un movimiento. */
export function MovementSheet({ movement, onClose }: { movement: Movement; onClose: () => void }) {
  const { data: categories = [] } = useCategories()
  const { data: cards = [] } = useCards()
  const refresh = useRefreshMoney()
  const toast = useToast()
  const [amount, setAmount] = useState(String(movement.amount))
  const [description, setDescription] = useState(movement.merchant || movement.description)
  const [category, setCategory] = useState(movement.category)
  const [method, setMethod] = useState<PaymentMethod>(movement.paymentMethod || 'credit_card')
  const [card, setCard] = useState<string | null>(movement.card || null)
  const [date, setDate] = useState(dayOf(movement.date))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const review = movement.status === 'review'
  const { pay, unpay } = useCardPayment()
  const cardName = cards.find((c) => c._id === movement.card)?.name
  const shown = categories.filter((c) => c.key === movement.category || (!c.hidden && (c.type === movement.type || c.key === 'otros')))

  const body = () => {
    const value = Number(amount.replace(/,/g, ''))
    if (!value || value <= 0) throw new Error('Escribí un monto mayor a 0.')
    if (method === 'credit_card' && !card) throw new Error('Elegí con qué tarjeta pagaste.')
    return {
      amount: value,
      description: description.trim() || 'Gasto',
      category,
      paymentMethod: method,
      card: method === 'credit_card' ? card : null,
      date,
    }
  }

  const save = async () => {
    setError(null)
    setBusy(true)
    try {
      if (review) await api.post(`/movements/${movement._id}/confirm`, body())
      else await api.patch(`/movements/${movement._id}`, body())
      await refresh()
      toast(review ? 'Confirmado. La próxima vez lo registro así.' : 'Guardado.')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm('¿Borrar este movimiento? No se puede deshacer.')) return
    setBusy(true)
    try {
      await api.del(`/movements/${movement._id}`)
      await refresh()
      toast('Movimiento borrado.')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Sheet title={review ? 'Revisar movimiento' : 'Editar movimiento'} onClose={onClose}>
      <div className="row-between">
        <h2 className="title-sm">{review ? 'Revisar movimiento' : 'Editar movimiento'}</h2>
        <button className="btn ghost" onClick={onClose}>Cerrar</button>
      </div>
      {review && <p className="muted" style={{ fontSize: 14 }}>Llegó solo y no estaba seguro. Corregí lo que haga falta y confirmalo: la próxima vez lo hago así.</p>}

      <div className="field">
        <label htmlFor="m-amount">Monto ({movement.currency === 'USD' ? '$' : 'Q'})</label>
        <input id="m-amount" className="input num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="m-desc">Descripción</label>
        <input id="m-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="m-date">Fecha</label>
        <input id="m-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <span className="label">Categoría</span>
      <div className="grid4" style={{ marginTop: -8 }}>
        {shown.map((c) => (
          <button key={c.key} className="tile" aria-pressed={category === c.key} onClick={() => setCategory(c.key)} style={{ background: 'var(--surface-2)' }}>
            <span className="e" aria-hidden="true">{c.icon}</span>
            {c.name}
          </button>
        ))}
      </div>

      <PaymentPicker method={method} card={card} cards={cards} onChange={(m, c) => { setMethod(m); setCard(c) }} />

      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{review ? 'Confirmar' : 'Guardar'}</button>
      {!review && owedOnCard(movement) && (
        <button className="btn big" onClick={async () => { if (await pay(movement, cardName)) onClose() }} disabled={busy} style={{ color: 'var(--good)', background: 'var(--good-soft)' }}>
          Marcar pagado{cardName ? ` en ${cardName}` : ''}
        </button>
      )}
      {!review && movement.type === 'expense' && movement.card && movement.isPaid && (
        <button className="btn big" onClick={async () => { if (await unpay(movement)) onClose() }} disabled={busy} style={{ background: 'var(--surface-2)' }}>
          Marcar como no pagado
        </button>
      )}
      <button className="btn danger big" onClick={remove} disabled={busy}>Borrar</button>
    </Sheet>
  )
}

/** Forma de pago: tarjetas registradas primero, luego débito, efectivo y transferencia. */
export function PaymentPicker({
  method, card, cards, onChange, label = '¿Cómo pagaste?',
}: { method: PaymentMethod; card: string | null; cards: CreditCard[]; onChange: (m: PaymentMethod, card: string | null) => void; label?: string }) {
  const others: PaymentMethod[] = ['debit', 'cash', 'transfer']
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="label">{label}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {cards.map((c) => (
          <button key={c._id} className="chip" aria-pressed={method === 'credit_card' && card === c._id} onClick={() => onChange('credit_card', c._id)} style={{ background: method === 'credit_card' && card === c._id ? undefined : 'var(--surface-2)' }}>
            <MiniCard network={c.network} />
            {c.name}
          </button>
        ))}
        {others.map((m) => (
          <button key={m} className="chip" aria-pressed={method === m} onClick={() => onChange(m, null)} style={{ background: method === m ? undefined : 'var(--surface-2)' }}>
            {METHOD_LABEL[m]}
          </button>
        ))}
      </div>
    </div>
  )
}
