import 'server-only'
import { notFound } from 'next/navigation'
import { requireFeature } from '@/lib/auth/access'
import { resellerAccess } from './access'

export { resellerAccess }

export async function requireResellers(locale: string, write?: 'create' | 'update') {
  const { profile } = await requireFeature(locale, 'resellers')
  const access = resellerAccess(profile)
  if (!access.read || (write && !access[write])) notFound()
  return access
}
