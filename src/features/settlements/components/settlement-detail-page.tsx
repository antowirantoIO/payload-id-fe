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
import { formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import type { SettlementItem } from '../contracts'
import { amounts, settlementListHref, toSettlementCsv } from '../model'
import { SettlementActions } from './settlement-actions'
import { SettlementStatusBadge, settlementDate } from './settlement-display'
import { useSettlements } from './settlement-provider'

const itemAmounts = ['transaction_amount', 'fee_amount', 'net_amount'] as const

function SettlementItems({ items, currency }: { items: SettlementItem[]; currency: string }) {
  const t = useTranslations('settlements')
  const locale = useLocale()
  const columns = useMemo<ColumnDef<SettlementItem>[]>(() => {
    const date = settlementDate(locale)
    return [
      {
        accessorKey: 'transaction_id',
        header: t('transactionId'),
        size: 300,
        cell: ({ row }) => <span className="font-mono">{row.original.transaction_id}</span>,
      },
      ...itemAmounts.map((key): ColumnDef<SettlementItem> => ({
        accessorKey: key,
        header: t(key),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatDecimalMoney(locale, currency, row.original[key])}
          </span>
        ),
      })),
      {
        accessorKey: 'created_at',
        header: t('created_at'),
        cell: ({ row }) => date(new Date(row.original.created_at)),
      },
    ]
  }, [locale, currency, t])
  return (
    <RecordTable
      title={t('items')}
      columns={columns}
      data={items}
      getRowId={(item) => item.id}
      emptyMessage={t('noItems')}
      sortBy="created_at"
      actions={
        <ExportCsvButton
          disabled={!items.length}
          onClick={() =>
            downloadFile(
              toSettlementCsv(
                ['transaction_id', ...itemAmounts, 'currency', 'created_at', 'data_source'],
                items.map((item) => [
                  item.transaction_id,
                  ...itemAmounts.map((field) => item[field]),
                  currency,
                  item.created_at,
                  'DEMO',
                ]),
              ),
              'settlement-items-demo.csv',
            )
          }
        />
      }
    />
  )
}

export function SettlementDetailPage({ id }: { id: string }) {
  const t = useTranslations('settlements')
  const table = useTranslations('table')
  const locale = useLocale()
  const { records, history, ready } = useSettlements()
  const record = records.get(id)
  const row = record?.settlement
  const entries = history.get(id)
  const timestamp = settlementDate(locale)
  const day = settlementDate(locale, true)
  const formatDate = (value?: string) => (value ? timestamp(new Date(value)) : '—')
  return (
    <div className="min-w-0 space-y-5">
      <RecordPageHeader
        title={t('detail')}
        reference={row?.settlement_reference}
        list={t('title')}
        href={settlementListHref}
        back={table('backToList')}
        actions={row && <SettlementActions row={row} />}
      />
      <p className="text-sm text-muted-foreground">{t('demo')}</p>
      {row && record ? (
        <>
          <RecordLayout
            summary={
              <RecordSummary title={table('recordSummary')}>
                <RecordSummaryHero
                  label={t('final_amount')}
                  value={formatDecimalMoney(locale, row.currency, row.final_amount)}
                  status={<SettlementStatusBadge status={row.status} />}
                />
                <RecordFields
                  summary
                  fields={amounts
                    .slice(0, -1)
                    .map((key) => [t(key), formatDecimalMoney(locale, row.currency, row[key])])}
                />
              </RecordSummary>
            }
          >
            <RecordCard
              title={t('detail')}
              fields={[
                [t('reference'), row.settlement_reference],
                [t('merchant'), row.merchant ? `${row.merchant.code} · ${row.merchant.name}` : '—'],
                [t('tenant'), row.tenant?.name ?? '—'],
                [t('mode'), t(`modes.${row.settlement_mode}`)],
                [
                  t('total_transactions'),
                  new Intl.NumberFormat(locale).format(row.total_transactions),
                ],
                [t('schedule_date'), day(new Date(row.schedule_date))],
                [t('cut_off_date'), day(new Date(row.cut_off_date))],
                [t('created_at'), formatDate(row.created_at)],
                [t('updated_at'), formatDate(row.updated_at)],
                [t('approved_by'), row.approved_by?.name ?? '—'],
                [t('approved_at'), formatDate(row.approved_at)],
                [t('processed_at'), formatDate(row.processed_at)],
                [t('completed_at'), formatDate(row.completed_at)],
                ...(row.status === 'FAILED'
                  ? ([
                      [t('failed_at'), formatDate(row.failed_at)],
                      [t('failure_reason'), row.failure_reason ?? '—'],
                    ] as [string, string][])
                  : []),
              ]}
            />
          </RecordLayout>
          <SettlementItems key={id} items={record.items} currency={row.currency} />
          {!!entries?.length && (
            <RecordCard title={t('history')}>
              <ol className="divide-y">
                {entries.toReversed().map(({ event, from, to }) => (
                  <li key={event.id} className="py-2 text-sm wrap-anywhere">
                    <strong>
                      {event.kind === 'trigger' ? t('trigger') : t(`actionNames.${event.action}`)}
                    </strong>{' '}
                    · <time dateTime={event.at}>{formatDate(event.at)}</time>
                    <p>
                      {from
                        ? t('historyTransition', {
                            from: t(`statuses.${from}`),
                            to: t(`statuses.${to}`),
                          })
                        : t('nextStatus', { status: t(`statuses.${to}`) })}
                    </p>
                    {event.kind === 'action' && event.reason && <p>{event.reason}</p>}
                  </li>
                ))}
              </ol>
            </RecordCard>
          )}
        </>
      ) : (
        <p role="status">{t(ready ? 'missing' : 'loading')}</p>
      )}
    </div>
  )
}
