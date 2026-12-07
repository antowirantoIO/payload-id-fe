import { notFound } from 'next/navigation'
import { z } from 'zod'
import { TransactionDetailPage } from '@/features/transactions/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; transactionId: string }>
}) {
  const { locale, transactionId } = await params
  const { profile } = await requireCapability(locale, 'payment/transactions')
  if (!z.uuid().safeParse(transactionId).success) notFound()
  const scope = `${profile.tenant_id}:${profile.merchant_id ?? ''}:${profile.id}`
  return <TransactionDetailPage key={`${scope}:${transactionId}`} id={transactionId} scope={scope} />
}
