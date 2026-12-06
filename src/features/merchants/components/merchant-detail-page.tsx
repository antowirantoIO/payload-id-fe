'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { ArrowRight, Check, Copy, Settings2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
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
import { MerchantSchedules, ScheduleProvider } from '@/features/settlement-schedules/client'
import { Link } from '@/i18n/navigation'
import { toMerchant, useMerchant, useMerchantActivity } from '../hooks/use-merchants'
import { type MerchantStatus, transitions } from '../lib/model'
import { type MerchantScheduleAccess, merchantScheduleContext } from '../lib/schedule-context'
import { MerchantNotFound } from './merchant-not-found'
import { MerchantStatusDialog } from './merchant-status-dialog'

type Activity = { id: string; created_at: string; message: string }

export function MerchantDetailPage({
  merchantId,
  scheduleAccess,
}: {
  merchantId: string
  scheduleAccess?: MerchantScheduleAccess
}) {
  const t = useTranslations('merchants')
  const scheduleText = useTranslations('settlementSchedules')
  const locale = useLocale()
  const merchantQuery = useMerchant(merchantId)
  const activityQuery = useMerchantActivity(merchantId)
  const merchant = merchantQuery.data ? toMerchant(merchantQuery.data) : undefined
  const [target, setTarget] = useState<MerchantStatus | null>(null)
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')
  if (merchantQuery.isPending)
    return <p className="text-sm text-muted-foreground">{t('loading')}</p>
  if (!merchant) return <MerchantNotFound />
  const schedules =
    !merchantQuery.isError && merchantQuery.data?.id === merchantId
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
  const activityColumns: ColumnDef<Activity>[] = [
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
    <div className="min-w-0 space-y-6">
      <RecordPageHeader
        title={t('detail.title')}
        description={t('detail.subtitle')}
        breadcrumbLabel={t('detail.breadcrumb')}
        list={t('title')}
        href="/merchants"
        back={t('backToMerchants')}
        actions={
          <Link
            href={`/merchants/${merchant.id}/edit`}
            className={buttonVariants({ size: 'toolbar' })}
          >
            <Settings2 aria-hidden="true" />
            {t('editMerchant')}
          </Link>
        }
      />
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
                  [
                    t('fields.code'),
                    <span key="code" className="inline-flex max-w-full items-center gap-1">
                      <span className="min-w-0 font-mono wrap-anywhere">{merchant.code}</span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('copyMerchantCode')}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(merchant.code)
                            setCopy('copied')
                          } catch {
                            setCopy('failed')
                          }
                        }}
                      >
                        {copy === 'copied' ? <Check /> : <Copy />}
                      </Button>
                    </span>,
                  ],
                  [t('fields.tier'), merchant.tier],
                  [t('fields.tenant'), merchant.tenant],
                  [t('fields.created_at'), formatter.format(new Date(merchant.created_at))],
                ]}
              />
              <p role="status" className="text-xs text-muted-foreground empty:hidden">
                {copy === 'idle' ? '' : t(copy === 'copied' ? 'copied' : 'copyFailed')}
              </p>
            </RecordSummary>
            <RecordCard
              title={t('lifecycleActions')}
              description={t('detail.lifecycleDescription')}
            >
              {transitions[merchant.status].length ? (
                <div className="grid gap-2">
                  {transitions[merchant.status].map((status) => (
                    <Button
                      key={status}
                      size="toolbar"
                      className="justify-between"
                      variant={
                        ['REJECTED', 'TERMINATED'].includes(status) ? 'destructive' : 'outline'
                      }
                      onClick={() => setTarget(status)}
                    >
                      {t(`statuses.${status}`)}
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  ))}
                  <p className="text-xs text-muted-foreground">{t('detail.reasonRequired')}</p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t('noTransitions')}</p>
              )}
            </RecordCard>
          </>
        }
      >
        <RecordCard
          title={t('detail.information')}
          description={t('detail.informationDescription')}
          fields={[
            [t('fields.code'), merchant.code],
            [t('fields.name'), merchant.name],
            [t('fields.legal_name'), merchant.legal_name || empty],
            [t('fields.business_type'), merchant.business_type || empty],
            [t('fields.business_category'), merchant.business_category || empty],
            [t('fields.npwp'), merchant.npwp || empty],
            [t('fields.nib'), merchant.nib || empty],
            [t('fields.website'), merchant.website || empty],
            [t('fields.address'), merchant.address || empty],
            [t('fields.city'), merchant.city || empty],
            [t('fields.province'), merchant.province || empty],
            [t('fields.postal_code'), merchant.postal_code || empty],
            [t('fields.id'), merchant.id],
            [t('fields.created_at'), formatter.format(new Date(merchant.created_at))],
            [t('fields.updated_at'), formatter.format(new Date(merchant.updated_at))],
          ]}
        />
        <RecordCard
          title={t('detail.settlementSettings')}
          description={t('detail.settlementDescription')}
          actions={
            schedules && (
              <a
                href="#settlement-schedules"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                {scheduleText('viewSchedules')}
              </a>
            )
          }
          fields={[
            [t('fields.settlement_mode'), merchant.settlement_mode || empty],
            [t('fields.settlement_schedule'), merchant.settlement_schedule || empty],
          ]}
        />
        <RecordCard
          title={t('detail.integrationSettings')}
          description={t('detail.integrationDescription')}
          fields={[
            [t('fields.is_sandbox'), environment],
            [t('fields.callback_url'), merchant.callback_url || empty],
            [t('fields.callback_url_sandbox'), merchant.callback_url_sandbox || empty],
            [t('fields.ip_whitelist'), merchant.ip_whitelist || empty],
          ]}
        />
      </RecordLayout>
      {schedules && (
        <ScheduleProvider key={schedules.scope} {...schedules}>
          <MerchantSchedules />
        </ScheduleProvider>
      )}
      <RecordTable
        key={merchantId}
        title={t('detailTabs.activity')}
        description={t('detail.activityDescription')}
        sortBy="created_at"
        isLoading={activityQuery.isPending}
        columns={activityColumns}
        data={(activityQuery.data ?? []).map((entry) => ({
          id: entry.id,
          created_at: entry.created_at,
          message: `${entry.action}${entry.user ? ` — ${entry.user.name}` : ''}`,
        }))}
        getRowId={(row) => row.id}
        emptyMessage={t('noActivity')}
      />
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
