import { TransactionsPage } from '@/features/transactions/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const { profile } = await requireCapability(locale, 'payment/transactions')
  const scope = `${profile.tenant_id}:${profile.merchant_id ?? ''}:${profile.id}`
  return <TransactionsPage key={scope} scope={scope} />
}
