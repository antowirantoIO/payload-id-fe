import { NextRequest } from 'next/server'
import { afterEach, expect, it, vi } from 'vitest'
import { csrfToken, validCsrf } from './csrf'

vi.mock('server-only', () => ({}))
afterEach(() => vi.unstubAllEnvs())

it('requires the configured origin and a token bound to the current session', () => {
  vi.stubEnv('AUTH_URL', 'https://dashboard.example')
  vi.stubEnv('AUTH_SECRET', 'test-secret-not-for-deployment')
  const token = csrfToken('session-a-bearer')
  const request = (origin?: string, csrf?: string) => {
    const headers = new Headers({ 'x-forwarded-host': 'other.example' })
    if (origin) headers.set('origin', origin)
    if (csrf) headers.set('x-csrf-token', csrf)
    return new NextRequest('https://dashboard.example/api/iam/merchants', {
      method: 'POST',
      headers,
    })
  }
  const trusted = 'https://dashboard.example'
  expect(validCsrf(request(trusted, token), 'session-a-bearer')).toBe(true)
  expect(validCsrf(request(trusted, token), 'session-b-bearer')).toBe(false)
  expect(validCsrf(request('https://other.example', token), 'session-a-bearer')).toBe(false)
  expect(validCsrf(request(undefined, token), 'session-a-bearer')).toBe(false)
  expect(validCsrf(request(trusted), 'session-a-bearer')).toBe(false)
  expect(validCsrf(request(trusted, 'malformed'), 'session-a-bearer')).toBe(false)
})
