import type { ReactNode } from 'react'
import { ChannelDemoProvider } from '@/features/channels/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { profile } = await requireCapability((await params).locale, 'provider/channels')
  const scope = JSON.stringify([profile.id, profile.tenant_id, profile.merchant_id])
  return (
    <ChannelDemoProvider key={scope} scope={scope} permissions={profile.permissions}>
      {children}
    </ChannelDemoProvider>
  )
}
