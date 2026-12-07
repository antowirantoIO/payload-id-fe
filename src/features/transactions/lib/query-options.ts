import { queryOptions } from '@tanstack/react-query'
import type { z } from 'zod'
import { transactionListSchema } from '../contracts'

export class TransactionApiError extends Error {
  constructor(public status: number) {
    super(`Payment request failed (${status})`)
  }
}

export async function fetchTransactions<T>(
  path: string,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  body?: string,
) {
  const response = await fetch(`/api/payments/transactions${path}`, {
    signal,
    cache: 'no-store',
    ...(body && { method: 'POST', body, headers: { 'Content-Type': 'application/json' } }),
  })
  if (!response.ok) throw new TransactionApiError(response.status)
  return schema.parse(await response.json())
}

export function transactionQueryOptions(scope: string, params: string) {
  return queryOptions({
    queryKey: ['payment-transactions', scope, params],
    queryFn: ({ signal }) => fetchTransactions('', transactionListSchema, signal, params),
    retry: false,
  })
}
