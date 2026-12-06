import { BatchDetailPage } from '@/features/recon-batches/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; batchId: string }>
}) {
  const { locale, batchId } = await params
  await requireCapability(locale, 'accounting/reconciliation')
  return <BatchDetailPage id={batchId} />
}
