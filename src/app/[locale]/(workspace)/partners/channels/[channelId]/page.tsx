import { ChannelsPage } from '@/features/channels/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; channelId: string }>
}) {
  const { locale, channelId } = await params
  await requireCapability(locale, 'provider/channels')
  return <ChannelsPage detailId={channelId} />
}
