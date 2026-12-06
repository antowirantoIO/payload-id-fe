'use client'

import type { ColumnDef, SortingState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { Button, buttonVariants } from '@/components/ui/button'
import { Link, useRouter } from '@/i18n/navigation'
import { compareDecimals, formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { BatchStatus, reconDateFormat } from './display'
import { disputesHref } from './dispute-model'
import { amounts, type Batch, batchHref, batchStatuses, counts, csv, sources } from './model'
import { useBatches } from './provider'
import { RunDialog } from './run-dialog'

const sorts = {
  newest: [{ id: 'recon_date', desc: true }],
  oldest: [{ id: 'recon_date', desc: false }],
} satisfies Record<string, SortingState>

export function BatchesPage() {
  const t = useTranslations('reconBatches')
  const d = useTranslations('reconDisputes')
  const locale = useLocale()
  const router = useRouter()
  const { batches, providers, permissions, ready } = useBatches()
  const [action, setAction] = useState<'import' | 'trigger' | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [sorting, setSorting] = useState<SortingState>(sorts.newest)
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const sort =
    sorting.length === 1 && sorting[0].id === 'recon_date'
      ? sorting[0].desc
        ? 'newest'
        : 'oldest'
      : 'custom'
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return applyTableFilter(
      Array.from(batches.values(), ({ batch }) => ({
        ...batch,
        provider_id: batch.provider?.id,
      })).filter(
        (row) =>
          !needle ||
          [
            row.id,
            row.provider?.name,
            row.provider?.code,
            row.tenant?.name,
            row.tenant?.code,
            row.file_name,
          ].some((value) => value?.toLowerCase().includes(needle)),
      ),
      filter,
    )
  }, [batches, filter, search])
  const columns = useMemo<ColumnDef<Batch>[]>(() => {
    const date = reconDateFormat(locale)
    return [
      {
        accessorKey: 'id',
        header: t('id'),
        cell: ({ row }) => (
          <RecordDetailLink href={batchHref(row.original.id)}>{row.original.id}</RecordDetailLink>
        ),
      },
      { id: 'provider', accessorFn: (row) => row.provider?.name ?? '—', header: t('provider') },
      { id: 'tenant', accessorFn: (row) => row.tenant?.name ?? '—', header: t('tenant') },
      {
        accessorKey: 'recon_date',
        header: t('date'),
        cell: ({ row }) => date.format(new Date(row.original.recon_date)),
      },
      {
        accessorKey: 'status',
        header: t('status'),
        cell: ({ row }) => <BatchStatus status={row.original.status} />,
      },
      {
        accessorKey: 'data_source',
        header: t('source'),
        cell: ({ row }) => t(`sources.${row.original.data_source}`),
      },
      ...(['total_matched', 'total_unmatched', 'total_disputed'] as const).map(
        (key): ColumnDef<Batch> => ({ accessorKey: key, header: t(key) }),
      ),
      {
        accessorKey: 'amount_difference',
        header: t('amount_difference'),
        sortingFn: (a, b) =>
          compareDecimals(a.original.amount_difference, b.original.amount_difference),
        cell: ({ row }) => formatDecimalMoney(locale, 'IDR', row.original.amount_difference),
      },
    ]
  }, [locale, t])
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        create={
          permissions.trigger
            ? { label: t('trigger'), disabled: !ready, onClick: () => setAction('trigger') }
            : undefined
        }
        extraActions={
          <>
            <Link
              href={disputesHref}
              className={buttonVariants({ variant: 'outline', size: 'toolbar', shape: 'pill' })}
            >
              {d('queue')}
            </Link>
            {permissions.import && (
              <Button
                variant="outline"
                disabled={!ready}
                size="toolbar"
                shape="pill"
                onClick={() => setAction('import')}
              >
                {t('import')}
              </Button>
            )}
          </>
        }
        exportCsv={{
          disabled: !ready || !rows.length,
          onClick: () =>
            downloadFile(
              csv(
                [
                  'id',
                  'provider_code',
                  'tenant_code',
                  'recon_date',
                  'recon_type',
                  'status',
                  'data_source',
                  ...counts,
                  ...amounts,
                ],
                rows.map((row) => [
                  row.id,
                  row.provider?.code,
                  row.tenant?.code,
                  row.recon_date,
                  row.recon_type,
                  row.status,
                  row.data_source,
                  ...counts.map((key) => row[key]),
                  ...amounts.map((key) => row[key]),
                ]),
              ),
              'recon-batches-demo.csv',
            ),
        }}
      />
      <TableWorkspace<Batch>
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        label={t('title')}
        notice={t('demo')}
        emptyMessage={t('empty')}
        sorting={sorting}
        onSortingChange={setSorting}
        density={density}
        onDensityChange={setDensity}
        onRowClick={({ original }) => router.push(batchHref(original.id))}
        toolbar={{
          search,
          onSearch: setSearch,
          searchLabel: t('search'),
          searchPlaceholder: t('placeholder'),
          filter,
          onFilter: setFilter,
          sort,
          sortOptions: [
            { value: 'newest', label: t('newest') },
            { value: 'oldest', label: t('oldest') },
          ],
          onSort: (value) => {
            if (value === 'newest' || value === 'oldest') setSorting(sorts[value])
          },
          onReset: () => {
            setSearch('')
            setFilter(EMPTY_FILTER)
          },
          quickFields: ['status', 'provider_id'],
          fields: [
            {
              id: 'status',
              type: 'enum',
              label: t('status'),
              options: batchStatuses.map((value) => ({ value, label: t(`statuses.${value}`) })),
            },
            {
              id: 'provider_id',
              type: 'enum',
              label: t('provider'),
              options: providers.map(({ id, name }) => ({ value: id, label: name })),
            },
            {
              id: 'data_source',
              type: 'enum',
              label: t('source'),
              options: sources.map((value) => ({ value, label: t(`sources.${value}`) })),
            },
            { id: 'recon_date', type: 'date', label: t('date') },
          ],
        }}
      />
      {action && <RunDialog kind={action} onClose={() => setAction(null)} />}
    </div>
  )
}
