import { ProvidersPage } from '@/features/providers/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; providerId: string }>
}) {
  const { locale, providerId } = await params
  const { profile } = await requireCapability(locale, 'provider/providers')
  return <ProvidersPage permissions={profile.permissions} detailId={providerId} />
}
