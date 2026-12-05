import { Building2Icon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { WorkspacePanel } from '@/components/shared/dashboard/workspace-panel'
import { requireProfile, resolveFeatureLanding } from '@/lib/auth/access'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const [feature, profile, t, account] = await Promise.all([
    resolveFeatureLanding(locale, 'business-profile'),
    requireProfile(locale),
    getTranslations('dashboardChrome'),
    getTranslations('app'),
  ])
  return (
    <>
      <WorkspaceHeader title={t(feature.label)} description={t('featureProfileDescription')} />
      <div className="mt-3 grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <aside className="rounded-md border bg-card p-5 text-center text-card-foreground">
          <span className="mx-auto flex size-18 items-center justify-center rounded-lg border bg-surface text-primary">
            <Building2Icon className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-4 font-semibold wrap-anywhere">{profile.name || account('profile')}</p>
          <p className="mt-1 text-xs wrap-anywhere text-muted-foreground">{profile.email}</p>
        </aside>
        <WorkspacePanel>
          <h2 className="border-b pb-3 text-lg font-semibold">{account('profile')}</h2>
          <dl className="mt-4 grid gap-4 rounded-lg border bg-surface p-4 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{account('tenant')}</dt>
              <dd className="mt-1 wrap-anywhere">{profile.tenant_id}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{account('merchant')}</dt>
              <dd className="mt-1 wrap-anywhere">
                {profile.merchant_id ?? account('notAssigned')}
              </dd>
            </div>
          </dl>
          <p className="mt-5 text-sm text-muted-foreground">{t('featurePendingDescription')}</p>
        </WorkspacePanel>
      </div>
    </>
  )
}
