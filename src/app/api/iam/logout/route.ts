import type { NextRequest } from 'next/server'
import { signOut } from '@/auth'
import { iamRequest } from '@/lib/api/server'
import { validCsrf, validOrigin } from '@/lib/auth/csrf'
import { getBackendSession } from '@/lib/auth/server-session'

const headers = { 'Cache-Control': 'no-store' }

export async function POST(request: NextRequest) {
  const session = await getBackendSession(request)
  if (!validOrigin(request) || (session && !validCsrf(request, session.backendToken))) {
    return Response.json({ code: 'CSRF_INVALID' }, { status: 403, headers })
  }

  if (session) {
    try {
      const upstream = await iamRequest('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.backendToken}` },
      })
      // IAM returns 401 for an expired or inactive session; signature errors are 403.
      if (upstream.status !== 204 && upstream.status !== 401) {
        return Response.json({ code: 'LOGOUT_UNAVAILABLE' }, { status: 503, headers })
      }
    } catch {
      return Response.json({ code: 'LOGOUT_UNAVAILABLE' }, { status: 503, headers })
    }
  }
  await signOut({ redirect: false })
  return new Response(null, { status: 204, headers })
}
