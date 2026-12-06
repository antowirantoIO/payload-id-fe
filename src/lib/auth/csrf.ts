import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { NextRequest } from 'next/server'

export function csrfToken(backendToken: string) {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is required')
  return createHmac('sha256', secret).update(`dashboard-csrf-v1\0${backendToken}`).digest('hex')
}

export function validOrigin(request: NextRequest) {
  const origin =
    process.env.AUTH_URL ??
    (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000')
  return Boolean(origin && request.headers.get('origin') === new URL(origin).origin)
}

export function validCsrf(request: NextRequest, backendToken: string) {
  if (!validOrigin(request)) return false
  const supplied = request.headers.get('x-csrf-token')
  return Boolean(
    supplied &&
    /^[a-f0-9]{64}$/.test(supplied) &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(csrfToken(backendToken))),
  )
}
