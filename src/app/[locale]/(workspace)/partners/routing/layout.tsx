import type { ReactNode } from 'react'
import { RoutingDemoProvider } from '@/features/routing/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { profile } = await requireCapability((await params).locale, 'provider/routing')
  const scope = JSON.stringify([profile.id, profile.tenant_id, profile.merchant_id])
  return (
    <RoutingDemoProvider key={scope} scope={scope} permissions={profile.permissions}>
      {children}
    </RoutingDemoProvider>
  )
}
