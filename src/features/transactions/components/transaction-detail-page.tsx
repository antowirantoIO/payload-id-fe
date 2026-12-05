'use client'

import { ArrowLeftIcon, BracesIcon, CopyIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
} from '@/components/shared/record-layout'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Link } from '@/i18n/navigation'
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
      <WorkspaceHeader
        title={t('detailTitle')}
        description={t('detailSubtitle')}
        breadcrumb={[
          { href: '/payments/transactions', label: t('title') },
          { label: t('detailBreadcrumb') },
        ]}
        actions={
          <Link
            href="/payments/transactions"
            className={buttonVariants({ variant: 'secondary', size: 'toolbar' })}
          >
            <ArrowLeftIcon aria-hidden="true" className="size-4" />
            {t('backToTransactions')}
          </Link>
        }
      />
      <RecordLayout
        summary={
          <RecordSummary title={t('detailSummary')} context={t('previewLabel')}>
            <div className="border-b pb-4">
              <p className="text-xs text-muted-foreground">{t('amount')}</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-2xl font-semibold tabular-nums wrap-anywhere">{amount}</p>
                {status}
              </div>
            </div>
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
