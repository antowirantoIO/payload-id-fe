import type { NextRequest } from 'next/server'
import { handlers } from '@/auth'

export const { GET } = handlers

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> },
) {
  const { nextauth } = await context.params
  // Only the CSRF-protected BFF logout may clear a dashboard session.
  if (nextauth[0] === 'signout') return Response.json({ code: 'USE_IAM_LOGOUT' }, { status: 405 })
  return handlers.POST(request)
}
