import { notFound } from 'next/navigation'
import { WalletDetailPage } from '@/features/wallets/client'
import { demoWalletHistory, findDemoWallet } from '@/features/wallets/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; merchantId: string }>
}) {
  const { locale, merchantId } = await params
  const { profile } = await requireCapability(locale, 'accounting/wallets')
  const wallet = findDemoWallet(profile, merchantId)
  if (!wallet) notFound()
  return <WalletDetailPage wallet={wallet} history={demoWalletHistory(wallet)} />
}
