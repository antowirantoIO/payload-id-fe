import { notFound } from 'next/navigation'
import { PayoutDetailPage } from '@/features/payouts/client'
import { findWorkspacePayout } from '@/features/payouts/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; payoutId: string }>
}) {
  const { locale, payoutId } = await params
  const { profile } = await requireCapability(locale, 'payment/payouts')
  const payout = findWorkspacePayout(profile, payoutId)
  if (!payout) notFound()
  return <PayoutDetailPage profile={profile} payout={payout} />
}
