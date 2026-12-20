import type { Budget } from './types'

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
