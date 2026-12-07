import { NextRequest } from 'next/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { serviceRequest } from '@/lib/api/server'
import { getServerProfile } from '@/lib/auth/server-profile'
import { getBackendSession } from '@/lib/auth/server-session'
import { GET, POST } from './route'

vi.mock('@/lib/api/server', () => ({ serviceRequest: vi.fn() }))
vi.mock('@/lib/auth/server-profile', () => ({ getServerProfile: vi.fn() }))
vi.mock('@/lib/auth/server-session', () => ({ getBackendSession: vi.fn() }))

const id = '00000000-0000-4000-8000-000000000001'
const upstream = vi.mocked(serviceRequest)
const profile = {
  id,
  tenant_id: id,
  merchant_id: id,
  tenant_type: 'RESELLER' as const,
  email: 'merchant@example.test',
  name: 'Merchant',
  roles: [],
  permissions: ['transaction.read'],
}
const call = (query = '', segments?: string[]) =>
  GET(new NextRequest(`https://dashboard.example/api/payments/transactions${query}`), {
    params: Promise.resolve({ segments }),
  })
const pagination = { current_page: 2, per_page: 20, total_items: 0, total_pages: 0 }

it('routes structured filtering to Payment without forwarding scoping overrides', async () => {
  upstream.mockResolvedValueOnce(Response.json({ data: [], pagination }))
  const query = {
    quick: [{ field: 'status', operator: 'in', values: ['PAID', 'SETTLED'] }],
    filter: {
      combinator: 'or',
      conditions: [{ field: 'paid_at', operator: 'is_known', values: [] }],
    },
    sort: [{ field: 'amount', desc: true }],
    search_terms: ['Ref 01', 'Customer Name'],
  }
  const request = new NextRequest('https://dashboard.example/api/payments/transactions', {
    method: 'POST',
    body: JSON.stringify({ page: 2, per_page: 20, merchant_id: 'other', query }),
  })
  const result = await POST(request, { params: Promise.resolve({}) })
  expect(result.status).toBe(200)
  expect(upstream).toHaveBeenCalledWith(
    'https://payment.example',
    '/transactions/query',
    expect.objectContaining({ method: 'POST' }),
  )
  expect(JSON.parse(String(upstream.mock.lastCall?.[2]?.body))).toEqual({
    page: 2,
    per_page: 20,
    query,
  })
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('PAYMENT_API_URL', 'https://payment.example')
  vi.mocked(getBackendSession).mockResolvedValue({
    backendToken: 'fixture',
    backendExpires: Date.now() + 1000,
  })
  vi.mocked(getServerProfile).mockResolvedValue(profile)
})
afterEach(() => vi.unstubAllEnvs())

it('forwards pagination and supported filters but never caller-supplied merchant or tenant scope', async () => {
  upstream.mockResolvedValueOnce(Response.json({ data: [], pagination }))
  const result = await call(
    '?page=2&per_page=20&status=PAID&search=%20ABC%20&amount_min=9007199254740993.0001&merchant_id=other&tenant_id=other',
  )
  expect(result.status).toBe(200)
  expect(result.headers.get('cache-control')).toBe('private, no-store')
  expect(upstream).toHaveBeenCalledWith('https://payment.example', '/transactions', {
    method: 'POST',
    headers: { Authorization: 'Bearer fixture' },
    body: JSON.stringify({
      page: 2,
      per_page: 20,
      search: 'ABC',
      status: 'PAID',
      amount_min: '9007199254740993.0001',
    }),
  })
})

it('blocks missing auth and permission, malformed IDs, and invalid list inputs', async () => {
  vi.mocked(getBackendSession).mockResolvedValueOnce(null)
  expect((await call()).status).toBe(401)
  vi.mocked(getServerProfile).mockResolvedValueOnce({ ...profile, permissions: [] })
  expect((await call()).status).toBe(403)
  expect((await call('', ['invalid'])).status).toBe(404)
  expect((await call('?per_page=1000')).status).toBe(400)
  expect(
    (await call('?amount_min=9007199254740993.0002&amount_max=9007199254740993.0001')).status,
  ).toBe(400)
  expect(upstream).not.toHaveBeenCalled()
})

it('preserves read scope on detail and history and does not disclose forbidden records', async () => {
  upstream.mockResolvedValueOnce(new Response(null, { status: 403 }))
  expect((await call('', [id])).status).toBe(404)
  upstream.mockResolvedValueOnce(
    Response.json({
      data: [
        {
          id,
          from_status: null,
          to_status: 'PAID',
          trigger: 'PROVIDER',
          created_at: '2026-11-14T00:00:00Z',
        },
      ],
    }),
  )
  expect((await call('', [id, 'history'])).status).toBe(200)
  expect(upstream).toHaveBeenLastCalledWith(
    'https://payment.example',
    `/transactions/${id}/history`,
    expect.objectContaining({ method: 'GET', headers: { Authorization: 'Bearer fixture' } }),
  )
})

it('rejects invalid detail and list responses instead of serving malformed financial data', async () => {
  upstream.mockResolvedValueOnce(Response.json({ data: { id, amount: 1 } }))
  expect((await call('', [id])).status).toBe(502)
  upstream.mockResolvedValueOnce(Response.json({ data: [], pagination }))
  expect((await call()).status).toBe(502)
})
