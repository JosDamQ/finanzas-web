import { type ChangeEvent, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CreditCardView } from '../components/CreditCardView'
import { Loading } from '../components/States'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { money } from '../lib/format'
import { useCard, useRefreshMoney } from '../lib/queries'
import type { CreditCard, Network } from '../lib/types'

const NETWORKS: { key: Exclude<Network, null>; label: string }[] = [
  { key: 'visa', label: 'Visa' },
  { key: 'mastercard', label: 'Mastercard' },
  { key: 'amex', label: 'Amex' },
]

export default function CardForm() {
  const { id } = useParams()
  const existing = useCard(id || '')
  if (id && existing.isLoading) return <Loading />
  return <Form key={id || 'nueva'} id={id} card={existing.data?.card} />
}

function Form({ id, card: c }: { id?: string; card?: CreditCard }) {
  const navigate = useNavigate()
  const refresh = useRefreshMoney()
  const toast = useToast()
  const [network, setNetwork] = useState<Network>(c?.network ?? null)
  const [f, setF] = useState({
    name: c?.name || '', alias: c?.alias || '', limitGTQ: c ? String(c.limitGTQ) : '', cutoffDay: c ? String(c.cutoffDay) : '',
    paymentDay: c ? String(c.paymentDay) : '', exchangeRate: c?.exchangeRate ? String(c.exchangeRate) : '', installmentsLimit: c?.installmentsLimit ? String(c.installmentsLimit) : '',
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  const save = async () => {
    setError(null)
    if (!f.name.trim()) return setError('Ponele nombre a la tarjeta.')
    if (!id && !network) return setError('Elegí si es Visa, Mastercard o Amex.')
    const day = (v: string) => Number(v)
    if (!(day(f.cutoffDay) >= 1 && day(f.cutoffDay) <= 31) || !(day(f.paymentDay) >= 1 && day(f.paymentDay) <= 31)) return setError('Los días de corte y pago van del 1 al 31.')
    const body: Record<string, unknown> = {
      name: f.name.trim(),
      alias: f.alias.trim() || null,
      network,
      limitGTQ: Number(f.limitGTQ) || 0,
      cutoffDay: day(f.cutoffDay),
      paymentDay: day(f.paymentDay),
      exchangeRate: Number(f.exchangeRate) || null,
    }
    if (f.installmentsLimit) body.installmentsLimit = Number(f.installmentsLimit)
    setBusy(true)
    try {
      const saved = id ? await api.patch<CreditCard>(`/credit-cards/${id}`, body) : await api.post<CreditCard>('/credit-cards', body)
      await refresh()
      toast(id ? 'Tarjeta actualizada.' : 'Tarjeta agregada.')
      navigate(`/tarjetas/${saved._id}`, { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!id || !window.confirm('¿Borrar esta tarjeta con todos sus consumos y cuotas? No se puede deshacer.')) return
    try {
      await api.del(`/credit-cards/${id}`)
      await refresh()
      navigate('/tarjetas', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <main className="app screen full">
      <div className="topbar">
        <h1 className="title-sm">{id ? 'Editar tarjeta' : 'Nueva tarjeta'}</h1>
        <button className="btn ghost" onClick={() => navigate(-1)}>Cancelar</button>
      </div>
      <div style={{ padding: '0 24px' }}>
        <CreditCardView network={network} name={f.name || 'Mi tarjeta'} amount={money(Number(f.limitGTQ) || 0, 'GTQ', { decimals: false })} sub="Límite" />
      </div>

      <span className="label">¿Qué tipo de tarjeta es?</span>
      <div className="grid3" style={{ marginTop: -6 }} role="group" aria-label="Tipo de tarjeta">
        {NETWORKS.map((n) => <button key={n.key} className="option" aria-pressed={network === n.key} onClick={() => setNetwork(n.key)}>{n.label}</button>)}
      </div>

      <div className="field"><label htmlFor="c-name">Nombre</label><input id="c-name" className="input" value={f.name} onChange={set('name')} placeholder="Gold BI" /></div>
      <div className="field">
        <label htmlFor="c-alias">Nombre en Wallet (para Apple Pay y la voz)</label>
        <input id="c-alias" className="input" value={f.alias} onChange={set('alias')} placeholder="Gold" />
      </div>
      <div className="grid3">
        <div className="field"><label htmlFor="c-limit">Límite Q</label><input id="c-limit" className="input num" inputMode="decimal" value={f.limitGTQ} onChange={set('limitGTQ')} /></div>
        <div className="field"><label htmlFor="c-cut">Día corte</label><input id="c-cut" className="input num" inputMode="numeric" value={f.cutoffDay} onChange={set('cutoffDay')} /></div>
        <div className="field"><label htmlFor="c-pay">Día pago</label><input id="c-pay" className="input num" inputMode="numeric" value={f.paymentDay} onChange={set('paymentDay')} /></div>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="c-rate">Tipo de cambio $</label><input id="c-rate" className="input num" inputMode="decimal" value={f.exchangeRate} onChange={set('exchangeRate')} placeholder="8" /></div>
        <div className="field"><label htmlFor="c-inst">Límite de cuotas Q</label><input id="c-inst" className="input num" inputMode="decimal" value={f.installmentsLimit} onChange={set('installmentsLimit')} placeholder="2× el límite" /></div>
      </div>

      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="btn primary big" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
      {id && <button className="btn danger big" onClick={remove}>Borrar tarjeta</button>}
    </main>
  )
}
