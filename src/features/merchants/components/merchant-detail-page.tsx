'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { ArrowRight, Copy, Settings2 } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { RecordTable } from '@/components/shared/data-table/record-table'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { SemanticStatus, type StatusTone } from '@/components/shared/semantic-status'
import { Button, buttonVariants } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MerchantSchedules, ScheduleProvider } from '@/features/settlement-schedules/client'
import { Link } from '@/i18n/navigation'
import { toMerchant, useMerchant, useMerchantActivity } from '../hooks/use-merchants'
import { merchantDetailTab, merchantDetailTabs } from '../lib/detail-tabs'
import { type MerchantStatus, transitions } from '../lib/model'
import { type MerchantScheduleAccess, merchantScheduleContext } from '../lib/schedule-context'
import { MerchantNotFound } from './merchant-not-found'
import { MerchantStatusDialog } from './merchant-status-dialog'

type Activity = { id: string; created_at: string; message: string }
const destructiveStatuses = new Set<MerchantStatus>(['SUSPENDED', 'REJECTED', 'TERMINATED'])

export function MerchantDetailPage({
  merchantId,
  scheduleAccess,
}: {
  merchantId: string
  scheduleAccess?: MerchantScheduleAccess
}) {
  const t = useTranslations('merchants')
  const locale = useLocale()
  const router = useRouter()
  const tabParam = useSearchParams().get('tab')
  const tab = merchantDetailTab(tabParam)
  const merchantQuery = useMerchant(merchantId)
  const merchant = merchantQuery.data ? toMerchant(merchantQuery.data) : undefined
  const [target, setTarget] = useState<MerchantStatus | null>(null)
  useEffect(() => {
    if (tabParam === null && window.location.hash === '#settlement-schedules') {
      const url = new URL(window.location.href)
      url.searchParams.set('tab', 'settlement')
      router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false })
    }
  }, [router, tabParam])
  if (merchantQuery.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('loading')}
      </p>
    )
  if (!merchant) return <MerchantNotFound />

  const schedules =
    tab === 'settlement' && !merchantQuery.isError && merchantQuery.data?.id === merchantId
      ? merchantScheduleContext(merchantQuery.data, scheduleAccess)
      : undefined
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  const empty = t('notProvided')
  const environment = merchant.is_sandbox ? t('environments.sandbox') : t('environments.production')
  const statusTone: StatusTone =
    merchant.status === 'ACTIVE'
      ? 'success'
      : ['REJECTED', 'TERMINATED', 'SUSPENDED'].includes(merchant.status)
        ? 'danger'
        : ['PENDING_KYC', 'PENDING_APPROVAL'].includes(merchant.status)
          ? 'warning'
          : 'neutral'
  const nextStatuses = transitions[merchant.status]
  const copyField = (value: string | null | undefined, label: string) =>
    value ? <CopyValue value={value} label={label} /> : empty

  return (
    <div className="min-w-0 space-y-4">
      <RecordPageHeader
        title={t('detail.title')}
        description={t('detail.subtitle')}
        breadcrumbLabel={t('detail.breadcrumb')}
        list={t('title')}
        href="/merchants"
        back={t('backToMerchants')}
        actions={
          <Link
            href={`/merchants/${encodeURIComponent(merchant.id)}/edit`}
            className={buttonVariants({ size: 'toolbar', variant: 'outline' })}
          >
            <Settings2 aria-hidden="true" />
            {t('editMerchant')}
          </Link>
        }
      />
      <Tabs
        value={tab}
        onValueChange={(value) => {
          const url = new URL(window.location.href)
          const next = merchantDetailTab(value)
          if (next === 'overview') url.searchParams.delete('tab')
          else url.searchParams.set('tab', next)
          url.hash = ''
          router.push(`${url.pathname}${url.search}`, { scroll: false })
        }}
      >
        <div className="min-w-0 overflow-x-auto border-b">
          <TabsList aria-label={t('detail.title')} variant="line" className="min-w-max border-b-0">
            {merchantDetailTabs.map((value) => (
              <TabsTrigger key={value} value={value}>
                {t(`detailTabs.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div className="pt-2">
          <RecordLayout
            summary={
              <>
                <RecordSummary title={t('detail.recordSummary')} context={environment}>
                  <RecordSummaryHero
                    label={t('detail.recordLabel')}
                    value={merchant.name}
                    valueAsHeading
                    description={merchant.legal_name || empty}
                    status={
                      <SemanticStatus label={t(`statuses.${merchant.status}`)} tone={statusTone} />
                    }
                  />
                  <RecordFields
                    summary
                    fields={[
                      [t('fields.code'), copyField(merchant.code, t('copyMerchantCode'))],
                      [t('fields.tier'), merchant.tier],
                      [t('fields.tenant'), merchant.tenant],
                    ]}
                  />
                </RecordSummary>
                <RecordCard
                  title={t('lifecycleActions')}
                  description={t('detail.lifecycleDescription')}
                >
                  {nextStatuses.length ? (
                    <div className="space-y-3">
                      <div className="grid gap-2">
                        {nextStatuses.map((next) => (
                          <Button
                            key={next}
                            type="button"
                            size="toolbar"
                            variant={destructiveStatuses.has(next) ? 'destructive' : 'outline'}
                            className="w-full justify-between"
                            onClick={() => setTarget(next)}
                          >
                            {t(`statuses.${next}`)}
                            <ArrowRight aria-hidden="true" />
                          </Button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">{t('detail.reasonRequired')}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">{t('noTransitions')}</p>
                  )}
                </RecordCard>
              </>
            }
          >
            <TabsContent value="overview" className="space-y-4">
              <RecordCard
                title={t('detail.information')}
                description={t('detail.informationDescription')}
                fields={[
                  [t('fields.legal_name'), merchant.legal_name || empty],
                  [t('fields.business_type'), merchant.business_type || empty],
                  [t('fields.business_category'), merchant.business_category || empty],
                  [t('fields.address'), merchant.address || empty],
                  [t('fields.city'), merchant.city || empty],
                  [t('fields.province'), merchant.province || empty],
                  [t('fields.postal_code'), merchant.postal_code || empty],
                  [t('fields.npwp'), merchant.npwp || empty],
                  [t('fields.nib'), merchant.nib || empty],
                  [t('fields.website'), merchant.website || empty],
                ]}
              />
              <details className="rounded-xl border bg-card px-5 py-3">
                <summary className="cursor-pointer font-medium">
                  {t('detail.recordDetails')}
                </summary>
                <dl className="mt-3 grid gap-3 break-words sm:grid-cols-3">
                  <div>
                    <dt className="text-muted-foreground">{t('fields.id')}</dt>
                    <dd>{copyField(merchant.id, t('detail.copyId'))}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('fields.created_at')}</dt>
                    <dd>{formatter.format(new Date(merchant.created_at))}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t('fields.updated_at')}</dt>
                    <dd>{formatter.format(new Date(merchant.updated_at))}</dd>
                  </div>
                </dl>
              </details>
            </TabsContent>
            <TabsContent value="settlement" className="space-y-4">
              <RecordCard
                title={t('detail.settlementSettings')}
                description={t('detail.settlementDescription')}
                fields={[
                  [t('fields.settlement_mode'), merchant.settlement_mode || empty],
                  [t('fields.settlement_schedule'), merchant.settlement_schedule || empty],
                ]}
              />
              {schedules && (
                <ScheduleProvider key={schedules.scope} {...schedules}>
                  <MerchantSchedules />
                </ScheduleProvider>
              )}
            </TabsContent>
            <TabsContent value="integration">
              <RecordCard
                title={t('detail.integrationSettings')}
                description={t('detail.integrationDescription')}
                fields={[
                  [t('fields.is_sandbox'), environment],
                  [
                    t('fields.callback_url'),
                    copyField(merchant.callback_url, t('detail.copyCallback')),
                  ],
                  [
                    t('fields.callback_url_sandbox'),
                    copyField(merchant.callback_url_sandbox, t('detail.copySandboxCallback')),
                  ],
                  [t('fields.ip_whitelist'), merchant.ip_whitelist || empty],
                ]}
              />
            </TabsContent>
            <TabsContent value="activity">
              {tab === 'activity' && <MerchantActivity key={merchantId} merchantId={merchantId} />}
            </TabsContent>
          </RecordLayout>
        </div>
      </Tabs>
      {target && (
        <MerchantStatusDialog
          ids={[merchant.id]}
          status={target}
          onClose={() => setTarget(null)}
          onComplete={() => setTarget(null)}
        />
      )}
    </div>
  )
}

function CopyValue({ value, label }: { value: string; label: string }) {
  const t = useTranslations('merchants')
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1">
      <span className="min-w-0 font-mono wrap-anywhere">{value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            toast.success(t('detail.valueCopied'))
          } catch {
            toast.error(t('copyFailed'))
          }
        }}
      >
        <Copy aria-hidden="true" />
      </Button>
    </span>
  )
}

function MerchantActivity({ merchantId }: { merchantId: string }) {
  const t = useTranslations('merchants')
  const locale = useLocale()
  const activityQuery = useMerchantActivity(merchantId)
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  const columns: ColumnDef<Activity>[] = [
    {
      accessorKey: 'created_at',
      header: t('fields.time'),
      cell: ({ row }) => formatter.format(new Date(row.original.created_at)),
    },
    {
      accessorKey: 'message',
      header: t('fields.activity'),
      cell: ({ row }) => (
        <span className="whitespace-normal wrap-anywhere">{row.original.message}</span>
      ),
    },
  ]
  return (
    <RecordTable
      title={t('detailTabs.activity')}
      description={t('detail.activityDescription')}
      sortBy="created_at"
      isLoading={activityQuery.isPending}
      columns={columns}
      data={(activityQuery.data ?? []).map((entry) => ({
        id: entry.id,
        created_at: entry.created_at,
        message: `${entry.action}${entry.user ? ` — ${entry.user.name}` : ''}`,
      }))}
      getRowId={(row) => row.id}
      emptyMessage={t(activityQuery.isError ? 'detail.activityUnavailable' : 'noActivity')}
    />
  )
}
