import { notFound } from 'next/navigation'
import { JournalPage } from '@/features/ledger/client'
import { ledgerWorkspace } from '@/features/ledger/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; journalId: string }>
}) {
  const { locale, journalId } = await params
  const { profile } = await requireCapability(locale, 'accounting/ledger')
  const { entries, canWrite } = ledgerWorkspace(profile)
  if (
    !entries.some((entry) => entry.journal_id === journalId) &&
    !(canWrite && /^MAN-[0-9A-F-]{36}$/.test(journalId))
  )
    notFound()
  return <JournalPage journalId={journalId} />
}
