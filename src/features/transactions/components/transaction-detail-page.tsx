'use client'

import { useQuery } from '@tanstack/react-query'
import { BracesIcon, CopyIcon } from 'lucide-react'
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
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { type Transaction, transactionDetailSchema, transactionHistorySchema } from '../contracts'
import { transactionFormatters } from '../lib/format'
import { fetchTransactions, TransactionApiError } from '../lib/query-options'
import { TransactionStatus } from './transaction-status'

export function TransactionDetailPage({ id, scope }: { id: string; scope: string }) {
  const t = useTranslations('transactions')
  const query = useQuery({
    queryKey: ['payment-transaction', scope, id],
    queryFn: ({ signal }) => fetchTransactions(`/${id}`, transactionDetailSchema, signal),
    retry: false,
  })
  const missing = query.error instanceof TransactionApiError && query.error.status === 404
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
      {query.isPending ? (
        <p role="status">{t('loading')}</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <p role="alert">{t(missing ? 'detailMissing' : 'error')}</p>
          {!missing && (
            <Button
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {t('retry')}
            </Button>
          )}
        </div>
      ) : (
        <TransactionRecord
          row={query.data.data}
          history={<TransactionHistory id={id} scope={scope} />}
        />
      )}
    </div>
  )
}

function TransactionRecord({ row, history }: { row: Transaction; history: React.ReactNode }) {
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
    <RecordLayout
      summary={
        <RecordSummary title={t('detailSummary')} context={row.environment}>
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
              <DialogTrigger className={buttonVariants({ variant: 'secondary', size: 'toolbar' })}>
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
          [
            t('amount'),
            <strong key="amount" className="font-semibold tabular-nums">
              {amount}
            </strong>,
          ],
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
      {history}
    </RecordLayout>
  )
}

function TransactionHistory({ id, scope }: { id: string; scope: string }) {
  const t = useTranslations('transactions')
  const { date } = transactionFormatters(useLocale())
  const query = useQuery({
    queryKey: ['payment-transaction', scope, id, 'history'],
    queryFn: ({ signal }) => fetchTransactions(`/${id}/history`, transactionHistorySchema, signal),
    retry: false,
  })
  if (query.isError)
    return (
      <RecordCard title={t('history')}>
        <p role="alert">{t('historyError')}</p>
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {t('retry')}
        </Button>
      </RecordCard>
    )
  return (
    <RecordTable
      title={t('history')}
      data={query.data?.data ?? []}
      getRowId={(row) => row.id}
      emptyMessage={t('historyEmpty')}
      isLoading={query.isPending}
      columns={[
        {
          accessorKey: 'created_at',
          header: t('updated_at'),
          cell: ({ row }) => date(row.original.created_at),
        },
        {
          accessorKey: 'from_status',
          header: t('fromStatus'),
          cell: ({ row }) =>
            row.original.from_status ? (
              <TransactionStatus value={row.original.from_status} t={t} />
            ) : (
              t('absent')
            ),
        },
        {
          accessorKey: 'to_status',
          header: t('toStatus'),
          cell: ({ row }) => <TransactionStatus value={row.original.to_status} t={t} />,
        },
        { accessorKey: 'trigger', header: t('historyTrigger') },
      ]}
    />
  )
}
