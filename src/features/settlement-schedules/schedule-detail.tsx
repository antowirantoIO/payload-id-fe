'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useRouter } from '@/i18n/navigation'
import { schedulesHref } from './model'
import { useSchedules } from './provider'
import { dateFormatter, ScheduleStatus } from './schedule-display'

export function ScheduleDetailPage({ id }: { id: string }) {
  const t = useTranslations('settlementSchedules')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const { records, merchant, canWrite, ready, remove } = useSchedules()
  const [confirming, setConfirming] = useState(false)
  const record = records.get(id)
  const config = record?.config
  const backHref = schedulesHref(merchant.id)
  const date = dateFormatter(locale)
  return (
    <div className="min-w-0 space-y-5">
      <RecordPageHeader
        title={t('detail')}
        list={t('title')}
        href={backHref}
        back={t('backToSchedules')}
        reference={config?.channel_code}
        actions={
          config &&
          canWrite && (
            <Button
              variant="outline"
              size="toolbar"
              disabled={!ready}
              onClick={() => setConfirming(true)}
            >
              {t('remove')}
            </Button>
          )
        }
      />
      <p className="text-sm text-muted-foreground">{t('demo')}</p>
      {record && config ? (
        <RecordLayout
          summary={
            <RecordSummary title={table('recordSummary')}>
              <RecordFields
                summary
                fields={[
                  [t('status'), <ScheduleStatus key="status" active={config.is_active} />],
                  [t('type'), config.settlement_type],
                  [t('mode'), t(`modes.${config.settlement_mode}`)],
                ]}
              />
            </RecordSummary>
          }
        >
          <RecordCard
            title={t('detail')}
            fields={[
              [t('configId'), config.id],
              [t('merchant'), merchant.label],
              [t('merchantId'), config.merchant_id],
              [t('tenantId'), config.tenant_id],
              [t('channel'), config.channel_code],
              [t('created'), date.format(new Date(config.created_at))],
              [t('updated'), date.format(new Date(config.updated_at))],
            ]}
          />
          <RecordCard title={t('windows')}>
            {record.windows.length ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{t('windowHelp')}</p>
                <ol className="space-y-2">
                  {record.windows.map((window, index) => (
                    <li key={window.id} className="rounded-md border p-3">
                      <p className="mb-2 text-sm font-medium">
                        {t('windowNumber', { number: index + 1 })}
                      </p>
                      <RecordFields
                        fields={[
                          [t('cutoffStart'), window.cutoff_time_start],
                          [t('cutoffEnd'), window.cutoff_time_end],
                          [t('settleAt'), window.settle_at_time],
                        ]}
                      />
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noWindows')}</p>
            )}
          </RecordCard>
        </RecordLayout>
      ) : (
        <p role="status">{t(ready ? 'errors.missing' : 'loading')}</p>
      )}
      {confirming && config && (
        <Dialog open onOpenChange={setConfirming}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('remove')}</DialogTitle>
              <DialogDescription>
                {t('deleteHelp', { channel: config.channel_code })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirming(false)}>
                {t('cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!remove(id)) {
                    toast.error(t('errors.missing'))
                    return
                  }
                  setConfirming(false)
                  toast.success(t('deleted'))
                  router.push(backHref)
                }}
              >
                {t('remove')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
