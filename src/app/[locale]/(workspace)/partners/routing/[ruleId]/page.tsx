import { RoutingPage } from '@/features/routing/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; ruleId: string }>
}) {
  const { locale, ruleId } = await params
  const { profile } = await requireCapability(locale, 'provider/routing')
  return <RoutingPage permissions={profile.permissions} detailId={ruleId} />
}
