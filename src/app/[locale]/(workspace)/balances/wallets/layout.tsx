import type { ReactNode } from 'react'
import { WalletProvider } from '@/features/wallets/client'
import { walletWorkspace } from '@/features/wallets/server'
import { requireCapability } from '@/lib/auth/access'

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>
  children: ReactNode
}) {
  const { profile } = await requireCapability((await params).locale, 'accounting/wallets')
  const workspace = walletWorkspace(profile)
  return (
    <WalletProvider key={workspace.scope} {...workspace}>
      {children}
    </WalletProvider>
  )
}
