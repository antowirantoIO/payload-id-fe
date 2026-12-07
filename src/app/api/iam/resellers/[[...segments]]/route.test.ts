import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { iamRequest } from '@/lib/api/server'
import { validCsrf } from '@/lib/auth/csrf'
import { getServerProfile } from '@/lib/auth/server-profile'
import { getBackendSession } from '@/lib/auth/server-session'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { GET, PATCH, POST, PUT } from './route'

vi.mock('@/lib/api/server', () => ({ iamRequest: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/access', () => ({ requireFeature: vi.fn() }))
vi.mock('@/lib/auth/csrf', () => ({ validCsrf: vi.fn() }))
vi.mock('@/lib/auth/server-profile', () => ({ getServerProfile: vi.fn() }))
vi.mock('@/lib/auth/server-session', () => ({ getBackendSession: vi.fn() }))

const id = '00000000-0000-4000-8000-000000000001'
const otherId = '00000000-0000-4000-8000-000000000002'
const input = {
  code: 'RS1',
  name: 'Reseller One',
  tier: 'BRONZE',
  contact_email: 'one@example.test',
}
const record = {
  ...input,
  id,
  type: 'RESELLER',
  status: 'PENDING',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}
const profile: WorkspaceProfile = {
  id: otherId,
  tenant_id: otherId,
  merchant_id: undefined,
  email: 'platform@example.test',
  name: 'Platform operator',
  tenant_type: 'PLATFORM',
  roles: [],
  permissions: ['tenant.view', 'tenant.update', 'tenant.create', 'merchant.view'],
}
const upstream = vi.mocked(iamRequest)
const route = (segments: string[] = []) => ({ params: Promise.resolve({ segments }) })
const req = (method = 'GET', body?: unknown, query = '') =>
  new NextRequest(`http://localhost/api/iam/resellers${query}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getBackendSession).mockResolvedValue({
    backendToken: 'fixture',
    backendExpires: Date.now() + 1000,
  })
  vi.mocked(getServerProfile).mockResolvedValue(profile)
  vi.mocked(validCsrf).mockReturnValue(true)
})

describe('reseller BFF', () => {
  it('scopes directory to resellers and forwards pagination', async () => {
    upstream.mockResolvedValueOnce(
      Response.json({ data: [record], pagination: { current_page: 2, has_next: true } }),
    )
    const response = await GET(req('GET', undefined, '?page=2&type=PLATFORM'), route())
    expect(response.status).toBe(200)
    expect((await response.json()).items).toEqual([record])
    expect(upstream.mock.calls[0][0]).toBe('/tenants?page=2&per_page=100&type=RESELLER')
  })

  it('forces RESELLER on create and never accepts caller-supplied status', async () => {
    upstream.mockResolvedValueOnce(Response.json({ data: record }, { status: 201 }))
    const response = await POST(
      req('POST', { ...input, type: 'PLATFORM', status: 'ACTIVE' }),
      route(),
    )
    expect(response.status).toBe(201)
    expect(JSON.parse(String(upstream.mock.calls[0][1]?.body))).toEqual({
      ...input,
      type: 'RESELLER',
    })
  })

  it('blocks missing sessions, missing CSRF, read-only writers, and non-platform workspaces', async () => {
    vi.mocked(getBackendSession).mockResolvedValueOnce(null)
    expect((await GET(req(), route())).status).toBe(401)
    vi.mocked(validCsrf).mockReturnValueOnce(false)
    expect((await POST(req('POST', input), route())).status).toBe(403)
    vi.mocked(getServerProfile).mockResolvedValueOnce({ ...profile, permissions: ['tenant.view'] })
    expect((await PUT(req('PUT', input), route([id]))).status).toBe(403)
    vi.mocked(getServerProfile).mockResolvedValueOnce({ ...profile, tenant_type: 'RESELLER' })
    expect((await GET(req(), route())).status).toBe(403)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('never writes to a platform tenant or edits a suspended reseller', async () => {
    upstream.mockResolvedValueOnce(Response.json({ data: { ...record, type: 'PLATFORM' } }))
    expect((await PUT(req('PUT', input), route([id]))).status).toBe(404)
    upstream.mockResolvedValueOnce(Response.json({ data: { ...record, status: 'SUSPENDED' } }))
    expect((await PUT(req('PUT', input), route([id]))).status).toBe(409)
    expect(upstream.mock.calls.every(([, init]) => init?.method === 'GET')).toBe(true)
  })

  it('enforces lifecycle transitions and sends only the supported status field', async () => {
    upstream.mockResolvedValueOnce(Response.json({ data: record }))
    expect(
      (await PATCH(req('PATCH', { status: 'TERMINATED' }), route([id, 'status']))).status,
    ).toBe(409)
    upstream
      .mockResolvedValueOnce(Response.json({ data: record }))
      .mockResolvedValueOnce(Response.json({ data: { ...record, status: 'ACTIVE' } }))
    expect(
      (
        await PATCH(
          req('PATCH', { status: 'ACTIVE', reason: 'not part of the contract' }),
          route([id, 'status']),
        )
      ).status,
    ).toBe(204)
    expect(upstream.mock.calls[2]).toEqual([
      `/tenants/${id}/status`,
      expect.objectContaining({ method: 'PATCH', body: '{"status":"ACTIVE"}' }),
    ])
  })

  it('refuses to return merchant records from any other tenant', async () => {
    upstream.mockResolvedValueOnce(Response.json({ data: record })).mockResolvedValueOnce(
      Response.json({
        data: [{ id, code: 'M1', name: 'Merchant One', status: 'ACTIVE', tenant: { id: otherId } }],
        pagination: { current_page: 1, has_next: false },
      }),
    )
    const result = await GET(req(), route([id, 'merchants']))
    expect(result.status).toBe(502)
    expect(upstream.mock.calls[1][0]).toBe(`/merchants?page=1&per_page=100&tenant_id=${id}`)
    expect(await result.json()).toEqual({ code: 'UNAVAILABLE' })
  })

  it('rejects an empty replacement channel list and deduplicates valid codes', async () => {
    upstream.mockResolvedValueOnce(Response.json({ data: record }))
    expect(
      (await PUT(req('PUT', { channel_codes: [] }), route([id, 'channel-access']))).status,
    ).toBe(400)
    upstream
      .mockResolvedValueOnce(Response.json({ data: record }))
      .mockResolvedValueOnce(Response.json({ data: {} }))
    const result = await PUT(
      req('PUT', { channel_codes: ['QRIS', 'QRIS', 'BNI_VA'] }),
      route([id, 'channel-access']),
    )
    expect(result.status).toBe(200)
    expect(await result.json()).toEqual({ channel_codes: ['QRIS', 'BNI_VA'] })
  })
})
