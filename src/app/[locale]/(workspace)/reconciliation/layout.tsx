import type { ReactNode } from 'react'
import { BatchProvider } from '@/features/recon-batches/client'
import { reconWorkspace } from '@/features/recon-batches/server'
import { requireCapability } from '@/lib/auth/access'

export default async function ReconciliationLayout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>
  children: ReactNode
}) {
  const { profile } = await requireCapability((await params).locale, 'accounting/reconciliation')
  const workspace = reconWorkspace(profile)
  return (
    <BatchProvider key={workspace.scope} {...workspace}>
      {children}
    </BatchProvider>
  )
}
