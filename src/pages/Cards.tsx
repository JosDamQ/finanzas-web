import { Link } from 'react-router'
import { CreditCardView } from '../components/CreditCardView'
import { IconPlus } from '../components/Icons'
import { ErrorState, Loading } from '../components/States'
import { money, shortDate } from '../lib/format'
import { useCards } from '../lib/queries'

export default function Cards() {
  const cards = useCards()
  return (
    <main className="screen">
      <div className="topbar">
        <h1 className="title">Tarjetas</h1>
        <Link to="/tarjetas/nueva" className="btn sm primary"><IconPlus size={14} stroke={3} />Nueva</Link>
      </div>
      {cards.isLoading && <Loading />}
      {cards.isError && <ErrorState error={cards.error} retry={cards.refetch} />}
      {cards.data?.length === 0 && (
        <div className="card empty">
          <span>Todavía no tenés tarjetas.</span>
          <Link to="/tarjetas/nueva" className="btn primary">Agregar tarjeta</Link>
        </div>
      )}
      {cards.data?.map((c) => {
        const pct = Math.round(c.usageRatio * 100)
        return (
          <Link key={c._id} to={`/tarjetas/${c._id}`} className="stack" style={{ gap: 8 }}>
            <CreditCardView network={c.network} name={c.name} amount={money(c.availableGTQ)} sub={`Disponible de ${money(c.limitGTQ, 'GTQ', { decimals: false })}`} />
            <div className="card stack" style={{ gap: 8, padding: '12px 16px' }}>
              <div className="row-between" style={{ fontSize: 14 }}>
                <span style={{ fontWeight: 700 }}>Total a pagar</span>
                <strong className="num">{money(Math.max(0, c.totalDebtGTQ))}</strong>
              </div>
              <div className="row-between muted" style={{ fontSize: 13 }}>
                <span>Para el {shortDate(c.statement.dueDate)}</span>
                <span className="num">{c.statement.amountGTQ > 0 ? money(c.statement.amountGTQ) : 'Nada'}</span>
              </div>
              <div className="bar" aria-hidden="true"><span style={{ width: `${Math.min(100, pct)}%`, background: pct >= 90 ? 'var(--warn-strong)' : pct >= 50 ? '#E8590C' : 'var(--accent)' }} /></div>
              <span className={pct >= 50 ? 'warn' : 'good'} style={{ fontSize: 12, fontWeight: 700 }}>{pct}% del límite usado</span>
              {!c.network && <span className="accent" style={{ fontSize: 13, fontWeight: 700 }}>Elegí si es Visa, Mastercard o Amex →</span>}
            </div>
          </Link>
        )
      })}
    </main>
  )
}
