import type { ReactNode } from 'react'
import { SettlementProvider } from '@/features/settlements/client'
import { settlementWorkspace } from '@/features/settlements/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>
  children: ReactNode
}) {
  const { profile } = await requireCapability((await params).locale, 'accounting/settlements')
  const workspace = settlementWorkspace(profile)
  return (
    <SettlementProvider key={workspace.scope} {...workspace}>
      {children}
    </SettlementProvider>
  )
}
