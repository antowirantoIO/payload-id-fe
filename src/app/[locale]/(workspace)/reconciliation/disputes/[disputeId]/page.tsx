import { DisputeDetailPage } from '@/features/recon-batches/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; disputeId: string }>
}) {
  const { locale, disputeId } = await params
  await requireCapability(locale, 'accounting/disputes')
  return <DisputeDetailPage id={disputeId} />
}
