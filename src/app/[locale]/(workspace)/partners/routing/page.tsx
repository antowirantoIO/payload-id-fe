import { RoutingPage } from '@/features/routing/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const access = await requireCapability((await params).locale, 'provider/routing')
  return <RoutingPage permissions={access.profile.permissions} />
}
