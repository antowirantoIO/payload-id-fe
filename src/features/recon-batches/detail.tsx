'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { ExportCsvButton } from '@/components/shared/data-table/export-csv-button'
import { RecordTable } from '@/components/shared/data-table/record-table'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { buttonVariants } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { BatchStatus, reconDateFormat } from './display'
import { type Dispute, disputeHref, disputesHref, itemResolution } from './dispute-model'
import {
  amounts,
  type BatchRecord,
  batchesHref,
  counts,
  csv,
  type Item,
  matchStatuses,
} from './model'
import { useBatches } from './provider'

const reportFields = [
  'transaction_id',
  'match_status',
  'internal_amount',
  'provider_amount',
  'amount_difference',
  'internal_status',
  'provider_status',
  'resolved_status',
  'notes',
] as const

function BatchItems({ items, disputes }: { items: Item[]; disputes: Map<string, Dispute> }) {
  const t = useTranslations('reconBatches')
  const d = useTranslations('reconDisputes')
  const locale = useLocale()
  const columns = useMemo<ColumnDef<Item>[]>(
    () => [
      {
        accessorKey: 'transaction_id',
        header: t('transaction'),
        cell: ({ row }) => row.original.transaction_id ?? '—',
      },
      {
        accessorKey: 'recon_provider_data_id',
        header: t('providerRecord'),
        cell: ({ row }) => row.original.recon_provider_data_id ?? '—',
      },
      {
        accessorKey: 'match_status',
        header: t('match'),
        cell: ({ row }) => t(`matches.${row.original.match_status}`),
      },
      {
        id: 'dispute',
        header: d('status'),
        cell: ({ row }) => {
          const dispute = disputes.get(row.original.id)
          return dispute ? (
            <Link
              className="text-primary underline underline-offset-2"
              href={disputeHref(dispute.id)}
            >
              {d('view')} · {d(`statuses.${dispute.status}`)}
            </Link>
          ) : (
            '—'
          )
        },
      },
      ...(['internal_amount', 'provider_amount', 'amount_difference'] as const).map(
        (key, index): ColumnDef<Item> => ({
          accessorKey: key,
          header: t(amounts[index]),
          cell: ({ row }) =>
            row.original[key] === undefined
              ? '—'
              : formatDecimalMoney(locale, 'IDR', row.original[key]),
        }),
      ),
      {
        accessorKey: 'internal_status',
        header: t('internalStatus'),
        cell: ({ row }) => row.original.internal_status ?? '—',
      },
      {
        accessorKey: 'provider_status',
        header: t('providerStatus'),
        cell: ({ row }) => row.original.provider_status ?? '—',
      },
      {
        accessorKey: 'created_at',
        header: t('created'),
        cell: ({ row }) => reconDateFormat(locale, true).format(new Date(row.original.created_at)),
      },
    ],
    [locale, t, d, disputes],
  )
  return (
    <RecordTable
      title={t('items')}
      data={items}
      columns={columns}
      getRowId={(item) => item.id}
      emptyMessage={t('noItems')}
      sortBy="created_at"
      actions={
        <ExportCsvButton
          disabled={!items.length}
          onClick={() =>
            downloadFile(
              csv(
                reportFields,
                items.map((row) => reportFields.map((field) => row[field])),
              ),
              'recon-report-demo.csv',
            )
          }
        />
      }
    />
  )
}

function BatchContent({ record }: { record: BatchRecord }) {
  const t = useTranslations('reconBatches')
  const table = useTranslations('table')
  const locale = useLocale()
  const d = useTranslations('reconDisputes')
  const { disputes } = useBatches()
  const { batch } = record
  const byItem = useMemo(
    () =>
      new Map(
        Array.from(disputes.values())
          .filter(({ dispute }) => dispute.recon_batch_id === batch.id)
          .map(({ dispute }) => [dispute.recon_item_id, dispute]),
      ),
    [disputes, batch.id],
  )
  const items = useMemo(
    () =>
      record.items.map((item) => {
        const status = itemResolution(byItem.get(item.id)?.status)
        return status ? { ...item, resolved_status: status } : item
      }),
    [record.items, byItem],
  )
  const unresolved = Array.from(byItem.values()).filter(
    ({ status }) => status !== 'RESOLVED' && status !== 'CLOSED',
  ).length
  const timestamp = reconDateFormat(locale, true)
  const date = reconDateFormat(locale)
  const percentage = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 })
  const total = batch.total_matched + batch.total_unmatched
  const fmt = (value?: string) => (value ? timestamp.format(new Date(value)) : '—')
  return (
    <>
      <RecordLayout
        summary={
          <RecordSummary title={table('recordSummary')}>
            <RecordSummaryHero
              label={t('amount_difference')}
              value={formatDecimalMoney(locale, 'IDR', batch.amount_difference)}
              status={<BatchStatus status={batch.status} />}
            />
            <RecordFields
              summary
              fields={amounts
                .slice(0, 2)
                .map((key) => [t(key), formatDecimalMoney(locale, 'IDR', batch[key])])}
            />
          </RecordSummary>
        }
      >
        <RecordCard
          title={t('detail')}
          fields={[
            [t('provider'), batch.provider?.name ?? '—'],
            [t('tenant'), batch.tenant?.name ?? '—'],
            [t('date'), date.format(new Date(batch.recon_date))],
            [t('type'), batch.recon_type],
            [t('source'), t(`sources.${batch.data_source}`)],
            [t('file'), batch.file_name ?? '—'],
            [t('created'), fmt(batch.created_at)],
            [t('updated'), fmt(batch.updated_at)],
            [t('started'), fmt(batch.started_at)],
            [t('completed'), fmt(batch.completed_at)],
          ]}
        />
        <RecordCard title={t('report')}>
          <div className="space-y-4">
            {byItem.size > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>{d('openCount', { count: unresolved })}</span>
                <Link
                  href={`${disputesHref}?batch=${encodeURIComponent(batch.id)}`}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  {d('queue')}
                </Link>
              </div>
            )}
            <RecordFields
              fields={[
                [t('matchRate'), percentage.format(total ? batch.total_matched / total : 0)],
                ...counts.map((key): [string, string] => [
                  t(key),
                  batch[key].toLocaleString(locale),
                ]),
              ]}
            />
            {items.length > 0 && (
              <RecordFields
                fields={matchStatuses.flatMap((status): [string, string][] => {
                  const count = items.filter((row) => row.match_status === status).length
                  return count ? [[t(`matches.${status}`), count.toLocaleString(locale)]] : []
                })}
              />
            )}
          </div>
        </RecordCard>
      </RecordLayout>
      <BatchItems key={batch.id} items={items} disputes={byItem} />
    </>
  )
}

export function BatchDetailPage({ id }: { id: string }) {
  const t = useTranslations('reconBatches')
  const table = useTranslations('table')
  const { batches, ready } = useBatches()
  const record = batches.get(id)
  return (
    <div className="min-w-0 space-y-5">
      <RecordPageHeader
        title={t('detail')}
        reference={record?.batch.id}
        href={batchesHref}
        list={t('title')}
        back={table('backToList')}
      />
      <p className="text-sm text-muted-foreground">{t('demo')}</p>
      {record ? (
        <BatchContent record={record} />
      ) : (
        <p role="status">{t(ready ? 'missing' : 'loading')}</p>
      )}
    </div>
  )
}
