import { SettlementDetailPage } from '@/features/settlements/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; settlementId: string }>
}) {
  const { locale, settlementId } = await params
  await requireCapability(locale, 'accounting/settlements')
  return <SettlementDetailPage id={settlementId} />
}
