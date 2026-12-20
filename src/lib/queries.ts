import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { Budget, BudgetSummary, CardDetail, Category, CreditCard, Movement, Paged, User } from './types'

export const keys = {
  me: ['me'] as const,
  cards: ['cards'] as const,
  card: (id: string) => ['cards', id] as const,
  categories: ['categories'] as const,
  movements: (params: string) => ['movements', params] as const,
  reviewCount: ['movements', 'review-count'] as const,
  budgets: ['budgets'] as const,
  budget: (id: string) => ['budgets', id] as const,
  summary: (id: string) => ['budgets', id, 'summary'] as const,
  currentSummary: ['budgets', 'current', 'summary'] as const,
}

export const useMe = () =>
  useQuery({ queryKey: keys.me, queryFn: () => api.get<User>('/users/profile'), retry: false, staleTime: Infinity })

export const useCards = () => useQuery({ queryKey: keys.cards, queryFn: () => api.get<CreditCard[]>('/credit-cards') })

export const useCard = (id: string) =>
  useQuery({ queryKey: keys.card(id), queryFn: () => api.get<CardDetail>(`/credit-cards/${id}`), enabled: Boolean(id) })

export const useCategories = () =>
  useQuery({ queryKey: keys.categories, queryFn: () => api.get<Category[]>('/categories'), staleTime: 5 * 60_000 })

export function useMovements(params: Record<string, string | undefined>) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString()
  return useQuery({ queryKey: keys.movements(qs), queryFn: () => api.get<Paged<Movement>>(`/movements?${qs}`) })
}

export const useReviewCount = () =>
  useQuery({ queryKey: keys.reviewCount, queryFn: () => api.get<{ count: number }>('/movements/review-count') })

export const useBudgets = () => useQuery({ queryKey: keys.budgets, queryFn: () => api.get<Budget[]>('/budgets') })

export const useBudget = (id?: string) =>
  useQuery({ queryKey: keys.budget(id || ''), queryFn: () => api.get<Budget>(`/budgets/${id}`), enabled: Boolean(id) })

export const useSummary = (id?: string) =>
  useQuery({ queryKey: keys.summary(id || ''), queryFn: () => api.get<BudgetSummary>(`/budgets/${id}/summary`), enabled: Boolean(id) })

export const useCurrentSummary = () =>
  useQuery({ queryKey: keys.currentSummary, queryFn: () => api.get<BudgetSummary | null>('/budgets/current/summary') })

/** Después de guardar algo de dinero, todo lo que depende de eso se vuelve a pedir. */
export function useRefreshMoney() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['movements'] }),
      qc.invalidateQueries({ queryKey: ['budgets'] }),
      qc.invalidateQueries({ queryKey: ['cards'] }),
    ])
}

/** Mapa key → categoría, con "otros" de respaldo. */
export function useCategoryMap() {
  const { data } = useCategories()
  const map = new Map((data || []).map((c) => [c.key, c]))
  return (key?: string | null): Category =>
    map.get(key || 'otros') || map.get('otros') || { key: 'otros', name: 'Otros', icon: '📦', color: '#868E96', type: 'expense', isDefault: true }
}
