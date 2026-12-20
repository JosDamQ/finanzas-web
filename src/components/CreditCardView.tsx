import type { Network } from '../lib/types'
import { IconContactless } from './Icons'

// Tarjeta dibujada según su red. Sin red (tarjetas viejas): borde punteado y aviso para elegirla.
const LOOK: Record<string, { bg: string; glow: string }> = {
  visa: { bg: 'linear-gradient(135deg, #14196B 0%, #2B4EE6 100%)', glow: 'rgba(255,255,255,0.08)' },
  mastercard: { bg: 'linear-gradient(135deg, #15171D 0%, #3A3F4E 100%)', glow: 'rgba(247,158,27,0.10)' },
  amex: { bg: 'linear-gradient(135deg, #1D5E9C 0%, #5B9BD5 100%)', glow: 'rgba(255,255,255,0.12)' },
}

export function NetworkLogo({ network, compact }: { network: Network; compact?: boolean }) {
  if (network === 'visa')
    return <span style={{ fontSize: compact ? 18 : 30, fontWeight: 800, fontStyle: 'italic', letterSpacing: -1, lineHeight: 1 }}>VISA</span>
  if (network === 'mastercard') {
    const d = compact ? 18 : 30
    return (
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <span style={{ display: 'flex' }}>
          <span style={{ width: d, height: d, borderRadius: '50%', background: '#EB001B' }} />
          <span style={{ width: d, height: d, borderRadius: '50%', background: '#F79E1B', marginLeft: -d * 0.4, opacity: 0.92 }} />
        </span>
        {!compact && <span style={{ fontSize: 9, fontWeight: 700 }}>mastercard</span>}
      </span>
    )
  }
  if (network === 'amex')
    return (
      <span style={{ border: '2px solid currentColor', borderRadius: 4, padding: '3px 6px', fontSize: compact ? 7 : 10, fontWeight: 800, lineHeight: 1.1, textAlign: 'center', letterSpacing: 0.5 }}>
        AMERICAN
        <br />
        EXPRESS
      </span>
    )
  return null
}

export function CreditCardView({
  network, name, amount, sub, compact,
}: { network: Network; name: string; amount: string; sub: string; compact?: boolean }) {
  const look = network ? LOOK[network] : null
  return (
    <div
      role="img"
      aria-label={`${name}${network ? `, ${network}` : ''}: ${sub} ${amount}`}
      style={{
        width: '100%', aspectRatio: '1.586', borderRadius: compact ? 14 : 18, padding: compact ? '12px 14px' : '18px 20px',
        background: look ? look.bg : 'var(--surface-2)', border: look ? 'none' : '2px dashed var(--line)',
        color: look ? '#fff' : 'var(--ink)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        position: 'relative', overflow: 'hidden', boxShadow: look ? '0 10px 24px rgba(17,19,24,0.18)' : 'none',
      }}
    >
      {look && <span style={{ position: 'absolute', right: -60, top: -70, width: 220, height: 220, borderRadius: '50%', background: look.glow }} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', gap: 8 }}>
        <span style={{ fontSize: compact ? 12 : 15, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        {look && <span style={{ opacity: 0.8 }}><IconContactless size={compact ? 16 : 22} stroke={1.8} /></span>}
      </div>
      {look && !compact && (
        <span style={{ width: 40, height: 30, borderRadius: 6, background: 'linear-gradient(135deg, #E9CF8A, #B8954A)', position: 'relative', display: 'block' }}>
          <span style={{ position: 'absolute', left: 0, right: 0, top: 10, height: 1, background: 'rgba(0,0,0,0.25)' }} />
          <span style={{ position: 'absolute', left: 0, right: 0, top: 19, height: 1, background: 'rgba(0,0,0,0.25)' }} />
          <span style={{ position: 'absolute', top: 0, bottom: 0, left: 14, width: 1, background: 'rgba(0,0,0,0.25)' }} />
        </span>
      )}
      {!look && !compact && <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--muted)' }}>Sin tipo · editala para elegir Visa, Mastercard o Amex</span>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', position: 'relative', gap: 6 }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontSize: 11, opacity: 0.85 }}>{sub}</span>
          <span className="num" style={{ fontSize: compact ? 16 : 22, fontWeight: 800, letterSpacing: -0.5 }}>{amount}</span>
        </span>
        <NetworkLogo network={network} compact={compact} />
      </div>
    </div>
  )
}

/** Mini tarjeta para listas y selects. */
export function MiniCard({ network }: { network: Network }) {
  const look = network ? LOOK[network] : null
  return (
    <span
      aria-hidden="true"
      style={{ width: 34, height: 22, borderRadius: 5, background: look ? look.bg : 'var(--surface-2)', border: look ? 0 : '1.5px dashed var(--line)', flexShrink: 0, display: 'inline-block' }}
    />
  )
}
