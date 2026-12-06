import { DisputesPage } from '@/features/recon-batches/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ batch?: string | string[] }>
}) {
  await requireCapability((await params).locale, 'accounting/disputes')
  const { batch } = await searchParams
  return <DisputesPage batchFilter={typeof batch === 'string' ? batch : undefined} />
}
