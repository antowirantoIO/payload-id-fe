import { redirect } from '@/i18n/navigation'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  await requireCapability(locale, 'accounting/schedules')
  await requireCapability(locale, 'iam/merchants')
  return redirect({ locale, href: '/merchants/manage' })
}
