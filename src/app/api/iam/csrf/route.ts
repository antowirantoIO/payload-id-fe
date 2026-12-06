import type { NextRequest } from 'next/server'
import { csrfToken } from '@/lib/auth/csrf'
import { getBackendSession } from '@/lib/auth/server-session'

export async function GET(request: NextRequest) {
  const session = await getBackendSession(request)
  const headers = { 'Cache-Control': 'no-store' }
  return session
    ? Response.json({ token: csrfToken(session.backendToken) }, { headers })
    : Response.json({ code: 'UNAUTHORIZED' }, { status: 401, headers })
}
