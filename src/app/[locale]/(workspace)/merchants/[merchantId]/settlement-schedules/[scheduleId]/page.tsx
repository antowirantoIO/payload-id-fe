import { notFound } from 'next/navigation'
import { MerchantScheduleDetailPage } from '@/features/merchants/client'
import { merchantScheduleAccess } from '@/features/merchants/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; merchantId: string; scheduleId: string }>
}) {
  const { locale, merchantId, scheduleId } = await params
  const { profile } = await requireCapability(locale, 'iam/merchants')
  const access = merchantScheduleAccess(profile)
  if (!access) notFound()
  return (
    <MerchantScheduleDetailPage merchantId={merchantId} scheduleId={scheduleId} access={access} />
  )
}
