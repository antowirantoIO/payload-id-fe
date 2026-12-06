import type { ReactNode } from 'react'
import { ReportsProvider } from '@/features/reports/client'
import { reportsWorkspace } from '@/features/reports/server'
import { requireFeature } from '@/lib/auth/access'

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const { profile } = await requireFeature(locale, 'reports')
  const workspace = reportsWorkspace(profile)
  return (
    <ReportsProvider key={workspace.scope} workspace={workspace}>
      {children}
    </ReportsProvider>
  )
}
