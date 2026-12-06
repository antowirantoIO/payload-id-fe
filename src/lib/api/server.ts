import 'server-only'
import { signIamRequest } from './iam-signature'

const apiPrefix = '/api/v1'

export async function iamRequest(path: string, init: RequestInit = {}) {
  const base = process.env.IAM_API_URL
  if (!base) throw new Error('IAM_API_URL is required')
  const secret = process.env.DASHBOARD_IAM_SIGNING_KEY
  if (!secret || !/^[0-9a-fA-F]{64}$/.test(secret)) {
    throw new Error('DASHBOARD_IAM_SIGNING_KEY must be 64 hex characters')
  }
  if (init.body != null && typeof init.body !== 'string') {
    throw new Error('IAM requires a serialized body')
  }
  if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Invalid IAM request path')
  const prefix = `${apiPrefix}/dashboard`
  const target = new URL(`${prefix}${path}`, 'https://iam.invalid')
  if (!target.pathname.startsWith(`${prefix}/`) || target.href.includes('#')) {
    throw new Error('Invalid IAM request path')
  }
  const headers = new Headers(init.headers)
  headers.set('content-type', 'application/json')
  const method = (init.method ?? 'GET').toUpperCase()
  const requestTarget = `${target.pathname}${target.search}`
  signIamRequest(requestTarget, method, headers, init.body ?? '', Buffer.from(secret, 'hex'))
  return serviceRequest(base, requestTarget.slice(apiPrefix.length), { ...init, method, headers })
}

export async function serviceRequest(base: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (!headers.has('content-type')) headers.set('content-type', 'application/json')
  return fetch(`${base.replace(/\/$/, '')}${apiPrefix}${path}`, {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
    headers,
  })
}
