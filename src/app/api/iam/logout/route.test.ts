import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { signOut } from '@/auth'
import { iamRequest } from '@/lib/api/server'
import { csrfToken } from '@/lib/auth/csrf'
import { getBackendSession } from '@/lib/auth/server-session'
import { POST } from './route'

vi.mock('server-only', () => ({}))
vi.mock('@/auth', () => ({ signOut: vi.fn() }))
vi.mock('@/lib/api/server', () => ({ iamRequest: vi.fn() }))
vi.mock('@/lib/auth/server-session', () => ({ getBackendSession: vi.fn() }))

const origin = 'https://dashboard.example'
const backendToken = 'fixture-bearer'
const request = (token?: string) =>
  new NextRequest(`${origin}/api/iam/logout`, {
    method: 'POST',
    headers: token ? { origin, 'X-CSRF-Token': token } : { origin },
  })

beforeEach(() => {
  vi.stubEnv('AUTH_URL', origin)
  vi.stubEnv('AUTH_SECRET', 'fixture-secret')
  vi.mocked(getBackendSession).mockResolvedValue({
    backendToken,
    backendExpires: Date.now() + 1000,
  })
})
afterEach(() => vi.unstubAllEnvs())

describe('dashboard logout', () => {
  it('requests revocation before clearing the Auth.js session', async () => {
    vi.mocked(iamRequest).mockResolvedValue(new Response(null, { status: 204 }))
    expect((await POST(request(csrfToken(backendToken)))).status).toBe(204)
    expect(iamRequest).toHaveBeenCalledWith('/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${backendToken}` },
    })
    expect(signOut).toHaveBeenCalledAfter(vi.mocked(iamRequest))
  })

  it('does not contact IAM without CSRF', async () => {
    expect((await POST(request())).status).toBe(403)
    expect(iamRequest).not.toHaveBeenCalled()
    expect(signOut).not.toHaveBeenCalled()
  })

  it('preserves the cookie so revocation can be retried after an upstream failure', async () => {
    vi.mocked(iamRequest).mockResolvedValue(new Response(null, { status: 403 }))
    expect((await POST(request(csrfToken(backendToken)))).status).toBe(503)
    expect(signOut).not.toHaveBeenCalled()
  })
})
