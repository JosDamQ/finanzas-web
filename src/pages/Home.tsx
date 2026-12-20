import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CreditCardView } from '../components/CreditCardView'
import { IconFace, IconGear } from '../components/Icons'
import { MovementRow, MovementSheet } from '../components/Movement'
import { ErrorState } from '../components/States'
import { useToast } from '../components/Toast'
import { errorMessage } from '../lib/api'
import { MONTHS, lastDayOfMonth, localParts, money, shortDate } from '../lib/format'
import { registerFaceId } from '../lib/passkeys'
import { useCards, useCurrentSummary, useMe, useMovements, useReviewCount } from '../lib/queries'
import type { Movement } from '../lib/types'

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Guatemala', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export default function Home() {
  const me = useMe()
  const summary = useCurrentSummary()
  const cards = useCards()
  const review = useReviewCount()
  const latest = useMovements({ limit: '5' })
  const [open, setOpen] = useState<Movement | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [offer, setOffer] = useState(Boolean((location.state as { offerFaceId?: boolean } | null)?.offerFaceId))

  const s = summary.data
  const section = s ? s.sections[s.currentSection ?? 0] : null
  const available = section ? section.income - section.savings : 0
  const freePct = section && available > 0 ? Math.max(0, Math.min(100, Math.round((section.freeToSpend / available) * 100))) : 0
  const { m, d } = localParts()
  const mon = MONTHS[m - 1].slice(0, 3)
  const range = s?.type === 'bi-weekly' && s.sections.length > 1 ? (d <= 15 ? `1–15 ${mon}` : `16–${lastDayOfMonth(localParts().y, m)} ${mon}`) : MONTHS[m - 1]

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
        {summary.isLoading && <div className="skeleton" style={{ height: 112, opacity: 0.25 }} />}
        {summary.isError && <p className="soft">{errorMessage(summary.error)}</p>}
        {s === null && (
          <div className="stack">
            <p className="soft">No tenés presupuesto para {MONTHS[m - 1]}.</p>
            <Link to="/presupuesto" className="btn" style={{ alignSelf: 'flex-start', color: 'var(--accent)' }}>Crear presupuesto</Link>
          </div>
        )}
        {section && (
          <Link to="/presupuesto" style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div className="ring" style={{ background: `conic-gradient(#fff 0 ${freePct}%, rgba(255,255,255,0.22) 0)` }}>
              <div>
                <span className="num" style={{ fontSize: 22, fontWeight: 800 }}>{freePct}%</span>
                <span style={{ fontSize: 11 }} className="soft">libre</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span className="soft" style={{ fontSize: 13 }}>{section.freeToSpend >= 0 ? 'Te quedan para gastar' : 'Te pasaste por'}</span>
              <span className="num" style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 }}>{money(Math.abs(section.freeToSpend))}</span>
              <span className="soft" style={{ fontSize: 13 }}>Gastado {money(section.spent, 'GTQ', { decimals: false })} · fuera del plan {money(section.unbudgeted, 'GTQ', { decimals: false })}</span>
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

      {cards.data && cards.data.length > 0 && (
        <div className="grid2">
          {cards.data.slice(0, 2).map((c) => {
            const pct = Math.round(c.usageRatio * 100)
            return (
              <Link key={c._id} to={`/tarjetas/${c._id}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <CreditCardView compact network={c.network} name={c.name} amount={money(c.availableGTQ, 'GTQ', { decimals: false })} sub="Disponible" />
                <span className="muted" style={{ fontSize: 12 }}>
                  <strong className={pct >= 50 ? 'warn' : 'good'}>{pct}% usado</strong> · paga {shortDate(c.nextPaymentDate)}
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
