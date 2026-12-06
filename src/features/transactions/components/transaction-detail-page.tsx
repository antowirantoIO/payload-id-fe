'use client'

import { BracesIcon, CopyIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { Transaction } from '../contracts'
import { transactionFormatters } from '../lib/format'
import { TransactionStatus } from './transaction-status'

export function TransactionDetailPage({ transaction: row }: { transaction: Transaction }) {
  const t = useTranslations('transactions')
  const { date, money } = transactionFormatters(useLocale())
  const [copy, setCopy] = useState<'idle' | 'success' | 'error'>('idle')
  const empty = t('absent')
  const amount = money(row.amount, row.currency)
  const created = date(row.created_at)
  const paid = row.paid_at ? date(row.paid_at) : empty
  const channel = row.channel?.name || row.channel_code || empty
  const status = <TransactionStatus value={row.status} t={t} />

  return (
    <div className="space-y-6">
      <RecordPageHeader
        title={t('detailTitle')}
        description={t('detailSubtitle')}
        breadcrumbLabel={t('detailBreadcrumb')}
        list={t('title')}
        href="/payments/transactions"
        back={t('backToTransactions')}
      />
      <RecordLayout
        summary={
          <RecordSummary title={t('detailSummary')} context={t('previewLabel')}>
            <RecordSummaryHero label={t('amount')} value={amount} status={status} />
            <RecordFields
              summary
              fields={[
                [t('merchant'), row.merchant?.name || empty],
                [t('reference'), row.platform_reference_id],
                [t('channel'), channel],
                [t('created_at'), created],
                [t('paid_at'), paid],
                [t('environment'), row.environment],
              ]}
            />
            <div className="grid gap-2 border-t pt-4">
              <Dialog>
                <DialogTrigger
                  className={buttonVariants({ variant: 'secondary', size: 'toolbar' })}
                >
                  <BracesIcon className="size-4" aria-hidden="true" />
                  {t('previewJson')}
                </DialogTrigger>
                <DialogContent className="sm:max-w-xl">
                  <DialogTitle>{t('previewJson')}</DialogTitle>
                  <pre className="max-h-[60dvh] overflow-auto rounded-sm bg-surface p-4 text-xs">
                    {JSON.stringify(row, null, 2)}
                  </pre>
                </DialogContent>
              </Dialog>
              <Button
                variant="outline"
                size="toolbar"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(row.platform_reference_id)
                    setCopy('success')
                  } catch {
                    setCopy('error')
                  }
                }}
              >
                <CopyIcon className="size-4" aria-hidden="true" />
                {t(copy === 'success' ? 'copied' : 'copyReference')}
              </Button>
              <p role="status" className="text-xs text-muted-foreground empty:hidden">
                {copy === 'success' ? t('copied') : copy === 'error' ? t('copyFailed') : ''}
              </p>
            </div>
          </RecordSummary>
        }
      >
        <RecordCard
          title={t('detailInformation')}
          description={t('detailInformationHint')}
          fields={[
            [t('reference'), row.platform_reference_id],
            [t('external_id'), row.external_id || empty],
            [t('merchant'), row.merchant?.name || empty],
            [t('detailMerchantCode'), row.merchant?.code || empty],
            [t('channel'), channel],
            [t('amount'), <strong className="font-semibold tabular-nums">{amount}</strong>],
            [t('status'), status],
            [t('provider'), row.provider?.name || empty],
            [t('type'), t(row.transaction_type)],
            [t('settlement'), t(row.settlement_status)],
            [t('fee'), money(row.fee_amount, row.currency)],
            [t('net'), row.net_amount == null ? empty : money(row.net_amount, row.currency)],
            [t('created_at'), created],
            [t('paid_at'), paid],
            [t('expired_at'), row.expired_at ? date(row.expired_at) : empty],
            [t('updated_at'), date(row.updated_at)],
            [t('descriptionField'), row.description || empty],
            [t('payment_code'), row.payment_code || empty],
            [t('payment_url'), row.payment_url || empty],
            [t('id'), row.id],
          ]}
        />
        <RecordCard
          title={t('customer')}
          fields={[
            [t('customer_name'), row.customer_name || empty],
            [t('customer_email'), row.customer_email || empty],
          ]}
        />
        {(row.failure_code || row.failure_message || row.failed_at) && (
          <RecordCard
            title={t('failure')}
            fields={[
              [t('failure_code'), row.failure_code || empty],
              [t('failure_message'), row.failure_message || empty],
              [t('failed_at'), row.failed_at ? date(row.failed_at) : empty],
            ]}
          />
        )}
      </RecordLayout>
    </div>
  )
}
