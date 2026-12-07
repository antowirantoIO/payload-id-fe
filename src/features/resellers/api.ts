import { useQuery } from '@tanstack/react-query'
import { fetchCsrf } from '@/lib/auth/csrf-client'
import { merchantList, resellerList, resellerSchema } from './contracts'

export class ResellerError extends Error {
  constructor(
    public status: number,
    public code?: string,
  ) {
    super(code ?? String(status))
  }
}

export async function request(path = '', method = 'GET', payload?: unknown, signal?: AbortSignal) {
  const headers = new Headers()
  if (method !== 'GET') {
    const csrf = await fetchCsrf()
    if (!csrf.token) throw new ResellerError(csrf.status, csrf.code)
    headers.set('X-CSRF-Token', csrf.token)
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(`/api/iam/resellers${path}`, {
    method,
    headers,
    signal,
    body: payload === undefined ? undefined : JSON.stringify(payload),
    cache: 'no-store',
    credentials: 'same-origin',
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new ResellerError(response.status, data?.code)
  return data
}

async function fetchPages<T>(
  load: (
    page: number,
  ) => Promise<{ items: T[]; pagination: { current_page: number; has_next: boolean } }>,
) {
  const rows: T[] = []
  for (let page = 1; page <= 100; page++) {
    const result = await load(page)
    if (result.pagination.current_page !== page) throw new Error('Unexpected page')
    rows.push(...result.items)
    if (!result.pagination.has_next) return rows
  }
  throw new Error('Directory exceeds supported size')
}

export const resellerKeys = {
  list: ['iam', 'resellers'] as const,
  detail: (id: string) => ['iam', 'reseller', id] as const,
}

export function useResellers() {
  return useQuery({
    queryKey: resellerKeys.list,
    retry: false,
    queryFn: ({ signal }) =>
      fetchPages(async (page) =>
        resellerList.parse(await request(`?page=${page}`, 'GET', undefined, signal)),
      ),
  })
}

export function useReseller(id: string) {
  return useQuery({
    queryKey: resellerKeys.detail(id),
    retry: false,
    queryFn: async ({ signal }) =>
      resellerSchema.parse(await request(`/${id}`, 'GET', undefined, signal)),
  })
}

export function useResellerMerchants(id: string) {
  return useQuery({
    queryKey: [...resellerKeys.detail(id), 'merchants'],
    retry: false,
    queryFn: ({ signal }) =>
      fetchPages(async (page) =>
        merchantList.parse(
          await request(`/${id}/merchants?page=${page}`, 'GET', undefined, signal),
        ),
      ),
  })
}
