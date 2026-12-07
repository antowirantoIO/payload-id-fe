import { requireResellers } from '@/features/resellers/server'
import { redirect } from '@/i18n/navigation'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  await requireResellers(locale)
  return redirect({ href: '/resellers', locale })
}
