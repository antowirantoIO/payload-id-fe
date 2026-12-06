'use client'

import { useTranslations } from 'next-intl'
import { ScheduleDetailPage, ScheduleProvider } from '@/features/settlement-schedules/client'
import { useMerchant } from '../hooks/use-merchants'
import { type MerchantScheduleAccess, merchantScheduleContext } from '../lib/schedule-context'
import { MerchantNotFound } from './merchant-not-found'

export function MerchantScheduleDetailPage({
  merchantId,
  scheduleId,
  access,
}: {
  merchantId: string
  scheduleId: string
  access: MerchantScheduleAccess
}) {
  const t = useTranslations('merchants')
  const merchant = useMerchant(merchantId)
  if (merchant.isPending) return <p role="status">{t('loading')}</p>
  const workspace =
    !merchant.isError && merchant.data?.id === merchantId
      ? merchantScheduleContext(merchant.data, access)
      : undefined
  if (!workspace) return <MerchantNotFound />
  return (
    <ScheduleProvider key={workspace.scope} {...workspace}>
      <ScheduleDetailPage id={scheduleId} />
    </ScheduleProvider>
  )
}
