import type { ReactNode } from 'react'
import { LedgerProvider } from '@/features/ledger/client'
import { demoLedgerAccounts, ledgerWorkspace } from '@/features/ledger/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>
  children: ReactNode
}) {
  const { profile } = await requireCapability((await params).locale, 'accounting/ledger')
  const { entries, scope, canWrite, tenant } = ledgerWorkspace(profile)
  return (
    <LedgerProvider
      key={scope}
      scope={scope}
      canWrite={canWrite}
      tenant={tenant}
      baseEntries={entries}
      baseAccounts={demoLedgerAccounts()}
    >
      {children}
    </LedgerProvider>
  )
}
