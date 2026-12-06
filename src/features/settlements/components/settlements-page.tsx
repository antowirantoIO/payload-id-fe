'use client'

import type { ColumnDef, SortingState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { useRouter } from '@/i18n/navigation'
import { compareDecimals, formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { type Settlement, settlementModes, settlementStatuses } from '../contracts'
import { amounts, searchSettlements, settlementHref, toSettlementCsv } from '../model'
import { SettlementActions, TriggerDialog } from './settlement-actions'
import { SettlementStatusBadge, settlementDate } from './settlement-display'
import { useSettlements } from './settlement-provider'

const sorts = {
  newest: [{ id: 'created_at', desc: true }],
  oldest: [{ id: 'created_at', desc: false }],
  highestAmount: [{ id: 'final_amount', desc: true }],
} satisfies Record<string, SortingState>

export function SettlementsPage() {
  const t = useTranslations('settlements')
  const locale = useLocale()
  const router = useRouter()
  const { records, permissions, ready } = useSettlements()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [sorting, setSorting] = useState<SortingState>(sorts.newest)
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const [triggerOpen, setTriggerOpen] = useState(false)
  const { approve, trigger } = permissions
  const sortOptions = (Object.keys(sorts) as (keyof typeof sorts)[]).map((value) => ({
    value,
    label: t(value),
  }))
  const sort =
    sortOptions.find(
      ({ value }) =>
        sorting.length === 1 &&
        sorting[0].id === sorts[value][0].id &&
        sorting[0].desc === sorts[value][0].desc,
    )?.value ?? 'custom'
  const columns = useMemo<ColumnDef<Settlement>[]>(() => {
    const date = settlementDate(locale, true)
    return [
      {
        accessorKey: 'settlement_reference',
        header: t('reference'),
        cell: ({ row: { original: row } }) => (
          <RecordDetailLink href={settlementHref(row.id)}>
            {row.settlement_reference}
          </RecordDetailLink>
        ),
      },
      {
        id: 'merchant',
        header: t('merchant'),
        accessorFn: (row) => row.merchant?.name ?? '',
        cell: ({ row: { original: row } }) =>
          row.merchant ? (
            <div className="min-w-32">
              <p className="font-medium">{row.merchant.name}</p>
              <p className="text-muted-foreground">{row.merchant.code}</p>
            </div>
          ) : (
            '—'
          ),
      },
      { id: 'tenant', header: t('tenant'), accessorFn: (row) => row.tenant?.name ?? '—' },
      {
        accessorKey: 'status',
        header: t('status'),
        cell: ({ row }) => <SettlementStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'settlement_mode',
        header: t('mode'),
        cell: ({ row }) => t(`modes.${row.original.settlement_mode}`),
      },
      {
        accessorKey: 'schedule_date',
        header: t('schedule_date'),
        cell: ({ row }) => date(new Date(row.original.schedule_date)),
      },
      {
        accessorKey: 'total_transactions',
        header: t('total_transactions'),
        cell: ({ row }) => new Intl.NumberFormat(locale).format(row.original.total_transactions),
      },
      {
        accessorKey: 'final_amount',
        header: t('final_amount'),
        sortingFn: (a, b) => compareDecimals(a.original.final_amount, b.original.final_amount),
        cell: ({ row: { original: row } }) => (
          <span className="font-medium tabular-nums">
            {formatDecimalMoney(locale, row.currency, row.final_amount)}
          </span>
        ),
      },
      {
        accessorKey: 'created_at',
        header: t('created_at'),
        cell: ({ row }) => date(new Date(row.original.created_at)),
      },
      ...(approve || trigger
        ? [
            {
              id: 'actions',
              header: t('actions'),
              enableSorting: false,
              cell: ({ row }) => <SettlementActions row={row.original} compact />,
            } satisfies ColumnDef<Settlement>,
          ]
        : []),
    ]
  }, [locale, t, approve, trigger])
  const rows = useMemo(
    () =>
      applyTableFilter(
        searchSettlements(
          Array.from(records.values(), ({ settlement }) => settlement),
          search,
        ),
        filter,
      ),
    [records, search, filter],
  )

  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        exportCsv={{
          disabled: !rows.length,
          onClick: () =>
            downloadFile(
              toSettlementCsv(
                [
                  'settlement_reference',
                  'merchant_code',
                  'tenant_code',
                  'status',
                  'settlement_mode',
                  'total_transactions',
                  ...amounts,
                  'currency',
                  'schedule_date',
                  'data_source',
                ],
                rows.map((row) => [
                  row.settlement_reference,
                  row.merchant?.code ?? '',
                  row.tenant?.code ?? '',
                  row.status,
                  row.settlement_mode,
                  String(row.total_transactions),
                  ...amounts.map((field) => row[field]),
                  row.currency,
                  row.schedule_date,
                  'DEMO',
                ]),
              ),
              'settlements-demo.csv',
            ),
        }}
        create={
          trigger
            ? { label: t('trigger'), onClick: () => setTriggerOpen(true), disabled: !ready }
            : undefined
        }
      />
      <TableWorkspace
        label={t('title')}
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        notice={t('demo')}
        emptyMessage={t(records.size ? 'noMatches' : 'empty')}
        sorting={sorting}
        onSortingChange={setSorting}
        density={density}
        onDensityChange={setDensity}
        onRowClick={({ original }) => router.push(settlementHref(original.id))}
        toolbar={{
          search,
          onSearch: setSearch,
          searchLabel: t('search'),
          searchPlaceholder: t('searchPlaceholder'),
          filter,
          onFilter: setFilter,
          sort,
          sortOptions,
          onSort: (value) => {
            if (Object.hasOwn(sorts, value)) setSorting(sorts[value as keyof typeof sorts])
          },
          onReset: () => {
            setSearch('')
            setFilter(EMPTY_FILTER)
          },
          quickFields: ['status', 'settlement_mode'],
          fields: [
            {
              id: 'status',
              type: 'enum',
              label: t('status'),
              options: settlementStatuses.map((value) => ({
                value,
                label: t(`statuses.${value}`),
              })),
            },
            {
              id: 'settlement_mode',
              type: 'enum',
              label: t('mode'),
              options: settlementModes.map((value) => ({ value, label: t(`modes.${value}`) })),
            },
            { id: 'schedule_date', type: 'date', label: t('schedule_date') },
          ],
        }}
      />
      {triggerOpen && <TriggerDialog onClose={() => setTriggerOpen(false)} />}
    </div>
  )
}
