// Formatos en español de Guatemala. Las fechas se muestran en hora de Guatemala.
const TZ = 'America/Guatemala'

export function money(amount: number, currency: 'GTQ' | 'USD' = 'GTQ', opts: { sign?: boolean; decimals?: boolean } = {}) {
  const decimals = opts.decimals ?? true
  const abs = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  })
  const sym = currency === 'USD' ? '$' : 'Q'
  const sign = amount < 0 ? '−' : opts.sign ? '+' : ''
  return `${sign}${sym}${abs}`
}

/** Q1.2k / Q950 para barras chicas. */
export function moneyShort(amount: number) {
  if (Math.abs(amount) >= 10000) return `Q${(amount / 1000).toFixed(0)}k`
  if (Math.abs(amount) >= 1000) return `Q${(amount / 1000).toFixed(1)}k`
  return `Q${Math.round(amount)}`
}

/** Fecha de hoy en Guatemala como AAAA-MM-DD. */
export function todayISO(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function localParts(d = new Date()) {
  const [y, m, day] = todayISO(d).split('-').map(Number)
  return { y, m, d: day }
}

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/** Una fecha sola (AAAA-MM-DD) es ese día en Guatemala, no medianoche UTC. */
const asDate = (iso: string) =>
  new Date(/^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(iso) ? `${iso.slice(0, 10)}T12:00:00-06:00` : iso)

export function dayLabel(iso: string) {
  const key = todayISO(asDate(iso))
  const today = todayISO()
  const yesterday = todayISO(new Date(Date.now() - 86400000))
  const label = new Intl.DateTimeFormat('es-GT', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'short' }).format(asDate(iso))
  if (key === today) return `Hoy · ${label}`
  if (key === yesterday) return `Ayer · ${label}`
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Día (AAAA-MM-DD) de una fecha guardada; las guardadas sin hora (medianoche UTC) son ese mismo día. */
export function dayOf(iso: string) {
  if (/^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(iso)) return iso.slice(0, 10)
  return todayISO(new Date(iso))
}

export function shortDate(iso: string) {
  return new Intl.DateTimeFormat('es-GT', { timeZone: TZ, day: 'numeric', month: 'short' }).format(asDate(iso))
}

/** "1 dic 2026" */
export function longDate(iso: string) {
  return new Intl.DateTimeFormat('es-GT', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(asDate(iso))
}

export function lastDayOfMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export const pad = (n: number) => String(n).padStart(2, '0')

export const METHOD_LABEL: Record<string, string> = {
  credit_card: 'Tarjeta',
  debit: 'Débito',
  cash: 'Efectivo',
  transfer: 'Transferencia',
}

export const SOURCE_LABEL: Record<string, string> = {
  apple_pay: 'Apple Pay',
  voice: 'por voz',
  shortcut: 'Atajo',
  budget: 'desde el presupuesto',
}
