import { money } from '../lib/format'
import type { BudgetLine } from '../lib/types'
import { IconCheck } from './Icons'

/** Un gasto del presupuesto con su check de pagado. Tocar toda la fila marca o desmarca. */
export function BudgetItemRow({ item, onToggle }: { item: BudgetLine; onToggle: () => void }) {
  const paid = Boolean(item.isPaid)
  return (
    <button className="budget-item" aria-pressed={paid} onClick={onToggle}
      aria-label={`${item.name}, ${money(item.amount)}. ${paid ? 'Pagado. Tocá para desmarcar' : 'Pendiente. Tocá para marcar pagado'}`}>
      <span className="check" aria-hidden="true">
        <span>{paid && <span style={{ color: '#fff', display: 'flex' }}><IconCheck size={14} stroke={3.5} /></span>}</span>
      </span>
      <span className="name">{item.name}</span>
      <span className="num amt">{money(item.amount)}</span>
    </button>
  )
}
