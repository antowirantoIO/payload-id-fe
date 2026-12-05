'use client'
import { useQuery } from '@tanstack/react-query'
import { Building2Icon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { RecordSection } from '@/components/shared/record-section'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth/client'
import { profileOptions } from '../queries/profile'
import { OperationalOverview } from './operational-overview'
export function AccountDashboard() {
  const t = useTranslations('app')
  const profile = useQuery(profileOptions())
  const { logout, isPending: loggingOut } = useLogout()
  return (
    <>
      <header className="portal-hero flex min-h-[122px] items-center gap-3.5 rounded-[20px] px-5 py-5 sm:px-6">
        <span className="flex size-[52px] shrink-0 items-center justify-center rounded-md border border-white/30 bg-white/15">
          <Building2Icon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          {profile.data?.name && (
            <p className="mb-0.5 text-xs text-white/80">{profile.data.name}</p>
          )}
          <h1 className="text-[23px] leading-7 font-semibold tracking-normal">{t('overview')}</h1>
          <p className="mt-1 text-xs text-white/80">{t('overviewDescription')}</p>
        </div>
      </header>
      {profile.data && <OperationalOverview profile={profile.data} />}
      <RecordSection title={t('profile')} className="mt-5 rounded-[20px] border bg-card p-5">
        {profile.isPending ? (
          <p role="status" className="mt-4">
            {t('loading')}
          </p>
        ) : profile.isError ? (
          <div className="mt-4 space-y-4">
            <p role="alert">{t('profileError')}</p>
            <Button
              variant="outline"
              className="min-h-11 shadow-none"
              onClick={() => profile.refetch()}
            >
              {t('retry')}
            </Button>
            <Button
              variant="outline"
              className="min-h-11 ml-3 shadow-none"
              disabled={loggingOut}
              onClick={logout}
            >
              {t('signInAgain')}
            </Button>
          </div>
        ) : !profile.data ? (
          <p>{t('empty')}</p>
        ) : (
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {[
              ['name', profile.data.name],
              ['email', profile.data.email],
              ['tenant', profile.data.tenant_id],
              ['merchant', profile.data.merchant_id ?? t('notAssigned')],
            ].map(([key, value]) => (
              <div key={key} className="min-w-0 border-b py-4">
                <dt className="text-sm text-muted-foreground">{t(key)}</dt>
                <dd className="mt-1 break-all font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </RecordSection>
      <p className="mt-6 text-sm text-muted-foreground">{t('foundationNote')}</p>
    </>
  )
}
