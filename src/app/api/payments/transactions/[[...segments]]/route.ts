import type { NextRequest } from 'next/server'
import { z } from 'zod'
import {
  structuredTransactionListInput,
  transactionDetailSchema,
  transactionHistorySchema,
  transactionListInput,
  transactionListSchema,
} from '@/features/transactions/contracts'
import { serviceRequest } from '@/lib/api/server'
import { getServerProfile } from '@/lib/auth/server-profile'
import { getBackendSession } from '@/lib/auth/server-session'
import { canViewModule } from '@/lib/auth/workspace'

const headers = { 'Cache-Control': 'private, no-store' }
const error = (status: number, code: string) => Response.json({ code }, { status, headers })

async function handle(
  request: NextRequest,
  { params }: { params: Promise<{ segments?: string[] }> },
) {
  const segments = (await params).segments ?? []
  const [id, section] = segments
  const structured = request.method === 'POST'
  if (
    segments.length > 2 ||
    (section && section !== 'history') ||
    (id && !z.uuid().safeParse(id).success) ||
    (structured && id)
  ) {
    return error(404, 'NOT_FOUND')
  }
  const session = await getBackendSession(request)
  if (!session) return error(401, 'UNAUTHORIZED')
  const profile = await getServerProfile()
  if (!profile) return error(502, 'PROFILE_UNAVAILABLE')
  if (!canViewModule(profile, 'payment', 'transactions')) return error(403, 'FORBIDDEN')
  const base = process.env.PAYMENT_API_URL
  if (!base) return error(503, 'PAYMENT_API_NOT_CONFIGURED')

  let rawInput: unknown
  if (structured) {
    try {
      const payload = await request.text()
      if (new TextEncoder().encode(payload).byteLength > 32768) return error(413, 'INVALID_FILTERS')
      rawInput = JSON.parse(payload)
    } catch {
      return error(400, 'INVALID_FILTERS')
    }
  }
  const input = id
    ? undefined
    : structured
      ? structuredTransactionListInput.safeParse(rawInput)
      : transactionListInput.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (input && !input.success) return error(400, 'INVALID_FILTERS')

  try {
    // Scope comes solely from the session bearer. Never forward browser-supplied tenant/merchant IDs.
    const path = id
      ? `/transactions/${id}${section ? '/history' : ''}`
      : structured
        ? '/transactions/query'
        : '/transactions'
    const upstream = await serviceRequest(base, path, {
      method: id ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${session.backendToken}` },
      body: input ? JSON.stringify(input.data) : undefined,
    })
    if (!upstream.ok) {
      if (upstream.status === 401) return error(401, 'UNAUTHORIZED')
      if (id && [403, 404].includes(upstream.status)) return error(404, 'NOT_FOUND')
      if (upstream.status === 403) return error(403, 'FORBIDDEN')
      if (structured && upstream.status === 400) return error(400, 'INVALID_FILTERS')
      if (structured && [404, 405].includes(upstream.status))
        return error(503, 'PAYMENT_QUERY_UNAVAILABLE')
      return error(502, 'PAYMENT_UNAVAILABLE')
    }
    const body: unknown = await upstream.json()
    if (input) {
      const list = transactionListSchema.parse(body)
      const { current_page, per_page, total_items, total_pages } = list.pagination
      if (
        current_page !== input.data.page ||
        per_page !== input.data.per_page ||
        total_pages !== Math.ceil(total_items / per_page) ||
        list.data.length > per_page
      ) {
        return error(502, 'PAYMENT_UNAVAILABLE')
      }
      return Response.json(list, { headers })
    }
    if (section) return Response.json(transactionHistorySchema.parse(body), { headers })
    const detail = transactionDetailSchema.parse(body)
    if (!id || detail.data.id.toLowerCase() !== id.toLowerCase())
      return error(502, 'PAYMENT_UNAVAILABLE')
    return Response.json(detail, { headers })
  } catch {
    return error(502, 'PAYMENT_UNAVAILABLE')
  }
}

export const GET = handle
export const POST = handle
