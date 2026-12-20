import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { api, errorMessage } from './api'
import { keys } from './queries'
import type { Budget, BudgetSection } from './types'

/** Lo que acepta PUT/POST /budgets (sin campos de la base como user o createdAt). */
export function budgetPayload(b: Pick<Budget, 'month' | 'year' | 'type' | 'sections'> & { currency?: string }) {
  return {
    month: b.month,
    year: b.year,
    type: b.type,
    ...(b.currency ? { currency: b.currency } : {}),
    sections: b.sections.map((s) => ({
      ...(s._id ? { _id: s._id } : {}),
      title: s.title,
      income: Number(s.income) || 0,
      savings: Number(s.savings) || 0,
      expenses: s.expenses.map((e) => ({
        ...(e._id ? { _id: e._id } : {}),
        name: e.name,
        amount: Number(e.amount) || 0,
        category: e.category || 'General',
        isPaid: Boolean(e.isPaid),
      })),
    })),
  }
}

/** Secciones vacías para un presupuesto nuevo. */
export function emptySections(type: 'monthly' | 'bi-weekly') {
  return type === 'bi-weekly'
    ? [
        { title: 'Primera quincena', income: 0, savings: 0, expenses: [] },
        { title: 'Segunda quincena', income: 0, savings: 0, expenses: [] },
      ]
    : [{ title: 'Mes completo', income: 0, savings: 0, expenses: [] }]
}

/**
 * Cuentas del presupuesto, igual que la app vieja: el presupuesto va aparte de los gastos.
 * Te queda = ingreso − renglones; pisto para gastar = te queda − ahorro.
 */
export function sectionMath(s: Pick<BudgetSection, 'income' | 'savings' | 'expenses'>) {
  const income = Number(s.income) || 0
  const savings = Number(s.savings) || 0
  const planned = s.expenses.reduce((a, e) => a + (Number(e.amount) || 0), 0)
  const paid = s.expenses.filter((e) => e.isPaid)
  const pending = s.expenses.filter((e) => !e.isPaid)
  return {
    income,
    savings,
    planned,
    remaining: income - planned,
    toSpend: income - planned - savings,
    paidCount: paid.length,
    paidTotal: paid.reduce((a, e) => a + (Number(e.amount) || 0), 0),
    pendingCount: pending.length,
    pendingTotal: pending.reduce((a, e) => a + (Number(e.amount) || 0), 0),
  }
}

/** La sección de hoy: en quincenal, la primera hasta el 15 y la segunda desde el 16. */
export function currentSectionIndex(b: Pick<Budget, 'type' | 'sections'>, day: number) {
  if (b.type === 'bi-weekly' && b.sections.length > 1) return day <= 15 ? 0 : 1
  return 0
}

const flip = (b: Budget, expenseId: string): Budget => ({
  ...b,
  sections: b.sections.map((s) => ({ ...s, expenses: s.expenses.map((e) => (e._id === expenseId ? { ...e, isPaid: !e.isPaid } : e)) })),
})

/**
 * Marcar o desmarcar un renglón como pagado. Solo cambia el check (no registra gastos ni toca tarjetas).
 * Se ve al instante y se guarda en orden, aunque toqués varios seguidos.
 */
export function useTogglePaid(onError: (message: string) => void) {
  const qc = useQueryClient()
  const queue = useRef(Promise.resolve())
  return (budgetId: string, expenseId: string) => {
    qc.setQueryData<Budget>(keys.budget(budgetId), (b) => (b ? flip(b, expenseId) : b))
    qc.setQueryData<Budget[]>(keys.budgets, (list) => list?.map((b) => (b._id === budgetId ? flip(b, expenseId) : b)))
    queue.current = queue.current
      .then(async () => {
        const latest = qc.getQueryData<Budget>(keys.budget(budgetId)) || qc.getQueryData<Budget[]>(keys.budgets)?.find((b) => b._id === budgetId)
        if (latest) await api.put(`/budgets/${budgetId}`, budgetPayload(latest))
      })
      .catch((e) => {
        onError(errorMessage(e))
        return qc.invalidateQueries({ queryKey: ['budgets'] })
      })
  }
}
