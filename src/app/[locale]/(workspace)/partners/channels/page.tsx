import { ChannelsPage } from '@/features/channels/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  await requireCapability((await params).locale, 'provider/channels')
  return <ChannelsPage />
}
