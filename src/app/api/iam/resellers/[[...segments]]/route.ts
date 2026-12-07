import type { NextRequest } from 'next/server'
import { z } from 'zod'
import {
  canEditProfile,
  channelAccess,
  channelInput,
  createInput,
  merchantList,
  profileInput,
  resellerList,
  resellerSchema,
  targetSchema,
  transitions,
} from '@/features/resellers/contracts'
import { resellerAccess } from '@/features/resellers/server'
import { iamRequest } from '@/lib/api/server'
import { validCsrf } from '@/lib/auth/csrf'
import { getServerProfile } from '@/lib/auth/server-profile'
import { getBackendSession } from '@/lib/auth/server-session'

type Params = { params: Promise<{ segments?: string[] }> }
const pagingInput = z.coerce.number().int().min(1).max(10000)
const noCache = { 'Cache-Control': 'no-store' }
const error = (status: number, code: string) =>
  Response.json({ code }, { status, headers: noCache })

async function handle(request: NextRequest, { params }: Params) {
  const [id, section, ...extra] = (await params).segments ?? []
  const method = request.method
  const validRoute =
    !extra.length &&
    ((!id && ['GET', 'POST'].includes(method)) ||
      (id && !section && ['GET', 'PUT'].includes(method)) ||
      (section === 'status' && method === 'PATCH') ||
      (section === 'channel-access' && ['GET', 'PUT'].includes(method)) ||
      (section === 'merchants' && method === 'GET'))
  if (!validRoute || (id && !z.uuid().safeParse(id).success)) return error(404, 'NOT_FOUND')

  const token = await getBackendSession(request)
  if (!token) return error(401, 'UNAUTHORIZED')
  if (method !== 'GET' && !validCsrf(request, token.backendToken)) return error(403, 'CSRF_INVALID')
  const profile = await getServerProfile()
  if (!profile) return error(502, 'UNAVAILABLE')
  const access = resellerAccess(profile)
  if (
    !access.read ||
    (method === 'POST' && !access.create) ||
    (['PUT', 'PATCH'].includes(method) && !access.update) ||
    (section === 'merchants' && !access.merchants)
  ) {
    return error(403, 'FORBIDDEN')
  }

  async function upstream(path: string, verb = 'GET', payload?: unknown) {
    const response = await iamRequest(path, {
      method: verb,
      body: payload === undefined ? undefined : JSON.stringify(payload),
      headers: {
        Authorization: `Bearer ${token?.backendToken}`,
        ...(payload === undefined ? {} : { 'X-Idempotency-Key': crypto.randomUUID() }),
      },
    })
    if (!response.ok) throw response.status
    return response.json()
  }

  try {
    const base = id ? `/tenants/${id}` : '/tenants'
    const page = pagingInput.safeParse(request.nextUrl.searchParams.get('page') ?? '1')
    if (!page.success) return error(400, 'INVALID_INPUT')
    const query = new URLSearchParams({ page: String(page.data), per_page: '100' })
    const input = method === 'GET' ? undefined : await request.json().catch(() => undefined)
    if (!id && method === 'GET') {
      query.set('type', 'RESELLER')
      const result = await upstream(`/tenants?${query}`)
      return Response.json(
        resellerList.parse({ items: result.data, pagination: result.pagination }),
        { headers: noCache },
      )
    }
    if (method === 'POST') {
      const parsed = createInput.safeParse(input)
      if (!parsed.success) return error(400, 'INVALID_INPUT')
      const result = await upstream(base, method, { ...parsed.data, type: 'RESELLER' })
      return Response.json(resellerSchema.parse(result.data), { status: 201, headers: noCache })
    }
    const current = resellerSchema.safeParse((await upstream(base)).data)
    if (!current.success || current.data.id !== id) return error(404, 'NOT_FOUND')
    if (section === 'merchants') {
      query.set('tenant_id', id)
      const result = await upstream(`/merchants?${query}`)
      const list = merchantList.parse({ items: result.data, pagination: result.pagination })
      if (list.items.some((row) => row.tenant?.id !== id)) return error(502, 'UNAVAILABLE')
      return Response.json(list, { headers: noCache })
    }
    if (section === 'channel-access') {
      const path = `${base}/channel-access`
      if (method === 'GET')
        return Response.json(channelAccess.parse((await upstream(path)).data), { headers: noCache })
      if (!canEditProfile(current.data.status)) return error(409, 'INVALID_STATUS')
      const parsed = channelInput.safeParse(input)
      if (!parsed.success) return error(400, 'INVALID_INPUT')
      await upstream(path, method, parsed.data)
      return Response.json(parsed.data, { headers: noCache })
    }
    if (section === 'status') {
      const parsed = z.object({ status: targetSchema }).safeParse(input)
      if (!parsed.success) return error(400, 'INVALID_INPUT')
      if (!transitions[current.data.status].includes(parsed.data.status))
        return error(409, 'INVALID_STATUS')
      await upstream(`${base}/status`, method, parsed.data)
      return new Response(null, { status: 204, headers: noCache })
    }
    if (method === 'PUT') {
      if (!canEditProfile(current.data.status)) return error(409, 'INVALID_STATUS')
      const parsed = profileInput.safeParse(input)
      if (!parsed.success) return error(400, 'INVALID_INPUT')
      await upstream(base, method, parsed.data)
      return new Response(null, { status: 204, headers: noCache })
    }
    return Response.json(current.data, { headers: noCache })
  } catch (cause) {
    if (cause === 401 || cause === 403 || cause === 404) return error(cause, 'ACCESS_DENIED')
    if (cause === 400 || cause === 409 || cause === 422) return error(cause, 'IAM_REJECTED')
    return error(502, 'UNAVAILABLE')
  }
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const PATCH = handle
