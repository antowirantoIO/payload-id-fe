import { notFound } from 'next/navigation'
import { PostJournalPage } from '@/features/ledger/client'
import { ledgerWorkspace } from '@/features/ledger/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { profile } = await requireCapability((await params).locale, 'accounting/ledger')
  if (!ledgerWorkspace(profile).canWrite) notFound()
  return <PostJournalPage />
}
