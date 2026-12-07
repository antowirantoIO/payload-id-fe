import { notFound } from 'next/navigation'
import { ResellerDirectory } from '@/features/resellers/client'
import { resellerAccess } from '@/features/resellers/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const { profile } = await requireCapability(locale, 'iam/tenants')
  const access = resellerAccess(profile)
  if (!access.read) notFound()
  return <ResellerDirectory canCreate={access.create} />
}
