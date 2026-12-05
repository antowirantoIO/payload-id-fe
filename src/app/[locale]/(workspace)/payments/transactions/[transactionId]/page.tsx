import { notFound } from 'next/navigation'
import { TransactionDetailPage } from '@/features/transactions/client'
import { findDemoTransaction } from '@/features/transactions/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; transactionId: string }>
}) {
  const { locale, transactionId } = await params
  await requireCapability(locale, 'payment/transactions')
  const transaction = findDemoTransaction(transactionId)
  if (!transaction) notFound()
  return <TransactionDetailPage transaction={transaction} />
}
