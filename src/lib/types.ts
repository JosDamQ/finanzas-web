export type Network = 'visa' | 'mastercard' | 'amex' | null
export type PaymentMethod = 'credit_card' | 'debit' | 'cash' | 'transfer'
export type Currency = 'GTQ' | 'USD'

export interface User {
  _id: string
  name: string
  email: string
}

export interface Category {
  key: string
  name: string
  icon: string
  color: string
  type: 'expense' | 'income'
  isDefault: boolean
  /** Eliminada: no se ofrece, pero los movimientos viejos la siguen mostrando. */
  hidden?: boolean
  keywords?: string[]
}

export interface Movement {
  _id: string
  type: 'expense' | 'income'
  amount: number
  currency: Currency
  date: string
  description: string
  merchant?: string | null
  category: string
  paymentMethod?: PaymentMethod | null
  card?: string | null
  isPaid?: boolean
  source?: 'manual' | 'apple_pay' | 'voice' | 'shortcut' | 'budget'
  status?: 'confirmed' | 'review'
}

/** Totales de un mes (AAAA-MM), en quetzales. */
export interface MonthTotal {
  month: string
  expenses: number
  incomes: number
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pages: number
}

export interface CreditCard {
  _id: string
  name: string
  alias?: string | null
  network: Network
  limitGTQ: number
  installmentsLimit: number
  exchangeRate: number
  cutoffDay: number
  paymentDay: number
  totalDebtGTQ: number
  availableGTQ: number
  availableUSD: number | null
  installmentsDebtGTQ: number
  availableInstallmentsGTQ: number
  usageRatio: number
  nextPaymentDate: string
  statement: Statement
}

/** Lo que toca pagar en la próxima fecha de pago (lo de hasta el corte de ese pago). */
export interface Statement {
  dueDate: string
  cutoffDate: string
  closed: boolean
  amountGTQ: number
  transactionsGTQ: number
  transactionsCount: number
  installmentsGTQ: number
  installmentsCount: number
  nextDueDate: string
  nextAmountGTQ: number
}

export interface Installment {
  _id: string
  description: string
  totalAmount: number
  currency: Currency
  totalInstallments: number
  paidInstallments: number
  amountPerInstallment: number
  startDate: string
  pendingInstallments: number
  remainingAmount: number
  /** Pagos hechos, en orden (los planes viejos pueden no tener todos). */
  payments?: { number: number; date: string; amount: number }[]
  /** Fecha de pago de cada cuota (AAAA-MM-DD). */
  dueDates?: string[]
}

export interface CardDetail {
  card: CreditCard
  transactions: Movement[]
  installments: Installment[]
}

export interface BudgetLine {
  _id?: string
  name: string
  amount: number
  category?: string
  isPaid?: boolean
}

export interface BudgetSection {
  _id?: string
  title: string
  income: number
  savings: number
  expenses: BudgetLine[]
}

export interface Budget {
  _id: string
  month: number
  year: number
  type: 'monthly' | 'bi-weekly'
  currency?: string
  sections: BudgetSection[]
}

export interface SummaryLine {
  _id: string
  name: string
  category: string | null
  planned: number
  spent: number
  remaining: number
  isPaid: boolean
  movements: number
}

export interface SummarySection {
  _id: string
  title: string
  income: number
  incomeReceived: number
  savings: number
  planned: number
  spent: number
  unbudgeted: number
  unbudgetedByCategory: { category: string; amount: number }[]
  freeToSpend: number
  lines: SummaryLine[]
}

export interface BudgetSummary {
  budgetId: string
  month: number
  year: number
  type: 'monthly' | 'bi-weekly'
  totals: Record<'income' | 'savings' | 'planned' | 'spent' | 'unbudgeted' | 'freeToSpend' | 'incomeReceived', number>
  sections: SummarySection[]
  currentSection?: number
}

export interface Parsed {
  type: 'expense' | 'income'
  amount: number | null
  currency: Currency
  date: string
  description: string
  category: string
  paymentMethod: PaymentMethod
  card: string | null
  confidence: { amount: boolean; category: string; paymentMethod: string; card: boolean }
}

export interface Passkey {
  _id: string
  name: string
  createdAt: string
  lastUsedAt?: string | null
}

export interface ApiKey {
  _id: string
  name: string
  prefix: string
  createdAt: string
  lastUsedAt?: string | null
}
