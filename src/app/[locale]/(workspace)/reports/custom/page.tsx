import { OperationalPage } from '@/features/reports/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  await requireCapability((await params).locale, 'accounting/reports')
  return <OperationalPage />
}
