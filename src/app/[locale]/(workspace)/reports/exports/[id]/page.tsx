import { ExportDetail } from '@/features/reports/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>
}) {
  const { locale, id } = await params
  await requireCapability(locale, 'accounting/exports')
  return <ExportDetail id={id} />
}
