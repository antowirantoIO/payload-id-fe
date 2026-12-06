import { ProviderCredentialsPage, ProviderDemoProvider } from '@/features/providers/client'
import { requireCapability } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { profile } = await requireCapability((await params).locale, 'provider/credentials')
  const scope = JSON.stringify([profile.id, profile.tenant_id, profile.merchant_id])
  return (
    <ProviderDemoProvider key={scope} scope={scope} permissions={profile.permissions}>
      <ProviderCredentialsPage permissions={profile.permissions} />
    </ProviderDemoProvider>
  )
}
