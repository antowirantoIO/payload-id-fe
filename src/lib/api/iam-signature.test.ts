import { afterEach, describe, expect, it, vi } from 'vitest'
import { signIamRequest } from './iam-signature'
import { iamRequest } from './server'

vi.mock('server-only', () => ({}))

const key = Buffer.alloc(32, 0x42)
const target = '/api/v1/dashboard/merchants/123/status?note=a%2Fb+%2B&tag=z&tag=a'
const body = '{"name":"Café ☕"}'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('dashboard IAM signing', () => {
  it('matches the UTF-8 and raw query interoperability vector in dashboard_signature_test.go', () => {
    const headers = new Headers({
      'content-type': 'application/json',
      authorization: 'Bearer fixture-token',
      'x-idempotency-key': 'fixture-operation',
    })
    signIamRequest(
      target,
      'PATCH',
      headers,
      body,
      key,
      1796544000,
      '550e8400-e29b-41d4-a716-446655440000',
    )
    expect(headers.get('content-digest')).toBe(
      'sha-256=:Fipvy8LrkmK10iNT2U6IuCHGfSWI7yRNgxn4y+FE2d8=:',
    )
    expect(headers.get('signature')).toBe(
      'dashboard=:xup7Osz+Yg3HGqUUje6kBGtvA+GV6T5J/gfTu4+lcbo=:',
    )
  })

  it('sends only signed requests and preserves the exact target and body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response())
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('IAM_API_URL', 'https://gateway.example/iam')
    vi.stubEnv('DASHBOARD_IAM_SIGNING_KEY', '')
    const path = target.slice('/api/v1/dashboard'.length)
    await expect(iamRequest(path)).rejects.toThrow('DASHBOARD_IAM_SIGNING_KEY')
    expect(fetchMock).not.toHaveBeenCalled()

    vi.stubEnv('DASHBOARD_IAM_SIGNING_KEY', key.toString('hex'))
    await iamRequest(path, {
      method: 'PATCH',
      body,
      headers: new Headers({ authorization: 'Bearer fixture-token' }),
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`https://gateway.example/iam${target}`)
    expect(init).toMatchObject({ method: 'PATCH', body, redirect: 'error', cache: 'no-store' })
    expect(init.headers.get('authorization')).toBe('Bearer fixture-token')
    expect(init.headers.get('signature')).toMatch(/^dashboard=:/)
  })
})
