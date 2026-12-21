import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { IconMic } from '../components/Icons'
import { PaymentPicker } from '../components/Movement'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { todayISO } from '../lib/format'
import { useCards, useCategories, useRefreshMoney } from '../lib/queries'
import type { Parsed, PaymentMethod } from '../lib/types'

// Dictado del navegador (Safari lo trae como webkitSpeechRecognition). Si no existe,
// el micrófono del teclado del iPhone también sirve.
type Recognition = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
const SpeechCtor = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition ||
  (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition

export default function Add() {
  const navigate = useNavigate()
  const toast = useToast()
  const refresh = useRefreshMoney()
  const { data: categories = [] } = useCategories()
  const { data: cards = [] } = useCards()

  const [text, setText] = useState('')
  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<'GTQ' | 'USD'>('GTQ')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('otros')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [card, setCard] = useState<string | null>(null)
  const [date, setDate] = useState(todayISO())
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const recRef = useRef<Recognition | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Interpreta la frase en el back (sin guardar) y llena los campos.
  useEffect(() => {
    if (!text.trim()) return
    const id = window.setTimeout(async () => {
      try {
        const p = await api.post<Parsed>('/capture/parse', { text })
        if (p.amount) setAmount(String(p.amount))
        setCurrency(p.currency)
        setType(p.type)
        setDescription(p.description)
        setCategory(p.category)
        setMethod(p.paymentMethod)
        setCard(p.card)
        setDate(p.date)
      } catch {
        // si falla, se llena a mano
      }
    }, 350)
    return () => window.clearTimeout(id)
  }, [text])

  const dictate = () => {
    if (!SpeechCtor) {
      inputRef.current?.focus()
      toast('Usá el micrófono del teclado para dictar.')
      return
    }
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new SpeechCtor()
    rec.lang = 'es-GT'
    rec.interimResults = false
    rec.onresult = (e) => setText(e.results[0][0].transcript)
    rec.onend = () => setListening(false)
    rec.onerror = () => {
      setListening(false)
      toast('No te escuché. Probá otra vez o escribilo.')
    }
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  const save = async () => {
    setError(null)
    const value = Number(amount.replace(/,/g, ''))
    if (!value || value <= 0) return setError('Escribí el monto.')
    if (method === 'credit_card' && !card) return setError('Elegí con qué tarjeta pagaste.')
    setBusy(true)
    try {
      await api.post('/movements', {
        type, amount: value, currency, description: description.trim() || undefined, category,
        paymentMethod: method, card: method === 'credit_card' ? card : null, date,
      })
      await refresh()
      toast(type === 'income' ? 'Ingreso guardado.' : 'Gasto guardado.')
      navigate(-1)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const shown = categories.filter((c) => !c.hidden && (c.type === type || c.key === 'otros'))
  const changeType = (next: 'expense' | 'income') => {
    if (next === type) return
    setType(next)
    const options = categories.filter((c) => !c.hidden && c.type === next)
    setCategory(next === 'expense' ? 'otros' : (options.find((c) => c.key === 'ingreso_extra') || options[0])?.key || 'otros')
  }

  return (
    <main className="app screen full">
      <div className="topbar">
        <h1 className="title" style={{ fontSize: 22 }}>{type === 'income' ? 'Nuevo ingreso' : 'Nuevo gasto'}</h1>
        <button className="btn ghost" onClick={() => navigate(-1)}>Cancelar</button>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <label htmlFor="phrase" className="sr-only">Frase del gasto</label>
        <input id="phrase" ref={inputRef} className="input" placeholder="45 almuerzo con la gold" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" enterKeyHint="done" />
        <button className="icon-btn" onClick={dictate} aria-label={listening ? 'Dejar de escuchar' : 'Dictar'} aria-pressed={listening} style={{ width: 52, height: 52, borderRadius: 14, background: listening ? 'var(--accent)' : 'var(--accent-soft)', color: listening ? '#fff' : 'var(--accent)' }}>
          <IconMic />
        </button>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <div className="seg" style={{ background: 'var(--surface-2)' }}>
          <button aria-pressed={type === 'expense'} onClick={() => changeType('expense')}>Gasto</button>
          <button aria-pressed={type === 'income'} onClick={() => changeType('income')}>Ingreso</button>
        </div>
        <label htmlFor="amount" className="muted" style={{ fontSize: 13, marginTop: 6 }}>Monto</label>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 4, maxWidth: '100%' }}>
          <button onClick={() => setCurrency(currency === 'GTQ' ? 'USD' : 'GTQ')} aria-label={`Moneda: ${currency === 'GTQ' ? 'quetzales' : 'dólares'}. Tocá para cambiar`} style={{ border: 0, background: 'none', fontSize: 40, fontWeight: 800, color: 'var(--muted)', padding: 0 }}>
            {currency === 'USD' ? '$' : 'Q'}
          </button>
          <input id="amount" className="num" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)}
            style={{ border: 0, background: 'transparent', fontSize: 48, fontWeight: 800, letterSpacing: -2, width: `${Math.min(9, Math.max(4, amount.length + 0.5))}ch`, minWidth: 0, textAlign: 'left', outline: 'none', padding: 0 }} />
        </div>
        <div className="stack" style={{ width: '100%', marginTop: 6, gap: 12 }}>
          <div className="field">
            <label htmlFor="desc">Descripción</label>
            <input id="desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Almuerzo" style={{ background: 'var(--surface-2)' }} />
          </div>
          <div className="field">
            <label htmlFor="date">Fecha</label>
            <input id="date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ background: 'var(--surface-2)' }} />
          </div>
        </div>
      </div>

      <span className="label">Categoría</span>
      <div className="grid4" style={{ marginTop: -8 }}>
        {shown.map((c) => (
          <button key={c.key} className="tile" aria-pressed={category === c.key} onClick={() => setCategory(c.key)}>
            <span className="e" aria-hidden="true">{c.icon}</span>
            {c.name}
          </button>
        ))}
      </div>

      <div className="card">
        <PaymentPicker method={method} card={card} cards={cards} onChange={(m, c) => { setMethod(m); setCard(c) }} label={type === 'income' ? '¿Dónde te cayó?' : '¿Cómo pagaste?'} />
      </div>

      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{busy ? 'Guardando…' : type === 'income' ? 'Guardar ingreso' : 'Guardar gasto'}</button>
    </main>
  )
}
