import { ChannelDemoProvider } from '@/features/channels/client'
import { ChannelMappingsPage } from '@/features/partner-mappings/client'
import { ProviderDemoProvider } from '@/features/providers/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { profile } = await requireCapability((await params).locale, 'provider/mappings')
  const scope = JSON.stringify([profile.id, profile.tenant_id, profile.merchant_id])
  return (
    <ProviderDemoProvider key={scope} scope={scope} permissions={profile.permissions}>
      <ChannelDemoProvider scope={scope} permissions={profile.permissions}>
        <ChannelMappingsPage scope={scope} permissions={profile.permissions} />
      </ChannelDemoProvider>
    </ProviderDemoProvider>
  )
}
