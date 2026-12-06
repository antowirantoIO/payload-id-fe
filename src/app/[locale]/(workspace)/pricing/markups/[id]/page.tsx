import { PricingDetail } from '@/features/pricing/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>
}) {
  const { locale, id } = await params
  await requireCapability(locale, 'accounting/fees')
  return <PricingDetail kind="markup" id={id} />
}
