import { LedgerPage } from '@/features/ledger/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ account?: string | string[] }>
}) {
  await requireCapability((await params).locale, 'accounting/ledger')
  const { account } = await searchParams
  const initialSearch =
    typeof account === 'string' && /^[A-Z0-9-]{2,20}$/.test(account) ? account : ''
  return <LedgerPage key={initialSearch} initialSearch={initialSearch} />
}
