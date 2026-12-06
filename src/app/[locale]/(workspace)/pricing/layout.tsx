import type { ReactNode } from 'react'
import { PricingProvider } from '@/features/pricing/client'
import { pricingWorkspace } from '@/features/pricing/server'
import { requireFeature } from '@/lib/auth/access'

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const { profile } = await requireFeature(locale, 'pricing')
  const workspace = pricingWorkspace(profile)
  return (
    <PricingProvider key={workspace.scope} workspace={workspace}>
      {children}
    </PricingProvider>
  )
}
