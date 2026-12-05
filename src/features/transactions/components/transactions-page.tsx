'use client'

import { useQuery } from '@tanstack/react-query'
import type {
  ColumnPinningState,
  RowSelectionState,
  SortingState,
  VisibilityState,
} from '@tanstack/react-table'
import { CopyIcon, DownloadIcon, RefreshCwIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { useRouter } from '@/i18n/navigation'
import { useTransactionTableConfig } from '../hooks/use-transaction-table-config'
import { useTransactionUI } from '../hooks/use-transaction-ui'
import { downloadTransactionsCSV } from '../lib/download'
import { applyTransactionFilter } from '../lib/filter'
import { transactionFormatters } from '../lib/format'
import { filterTransactions } from '../lib/mock'
import { transactionQueryOptions } from '../lib/query-options'
import { transactionSorting, transactionSortLabel } from '../lib/sorting'
import { defaultVisibility } from '../lib/views'
import { BulkActionDialog, type BulkRequest } from './bulk-action-dialog'
import { createTransactionColumns } from './transaction-columns'

export function TransactionsPage() {
  const tableConfig = useTransactionTableConfig()
  const t = useTranslations('transactions')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const filters = useTransactionUI((state) => state.filters)
  const setFilter = useTransactionUI((state) => state.setFilter)
  const reset = useTransactionUI((state) => state.reset)
  const [filter, setAdvancedFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [density, setDensity] = useState<'compact' | 'normal' | 'comfortable'>('normal')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(defaultVisibility)

  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>({
    left: ['select', 'platform_reference_id'],
    right: [],
  })
  const [sorting, setSorting] = useState<SortingState>([{ id: 'created_at', desc: true }])
  const sort = transactionSortLabel(sorting)
  const [bulkRequest, setBulkRequest] = useState<BulkRequest | null>(null)
  const [revision, setRevision] = useState(0)
  const query = useQuery(transactionQueryOptions(revision))
  const invalid = Boolean(
    (filters.start && filters.end && filters.start > filters.end) ||
    (filters.minimum && filters.maximum && Number(filters.minimum) > Number(filters.maximum)),
  )
  const rows = useMemo(
    () =>
      invalid ? [] : applyTransactionFilter(filterTransactions(query.data ?? [], filters), filter),
    [invalid, query.data, filters, filter],
  )
  function changeSort(value: string) {
    setSorting(transactionSorting(value))
  }
  const formatters = transactionFormatters(locale)
  const tableColumns = createTransactionColumns({ t, ...formatters })
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        refresh={{ disabled: query.isFetching, onClick: () => setRevision((value) => value + 1) }}
        exportCsv={{
          disabled: !rows.length || query.isError || query.isPending,
          onClick: () => downloadTransactionsCSV(rows),
        }}
      />
      <TableWorkspace
        label={t('title')}
        summaryBand={
          <>
            <span>{query.isPending ? t('loading') : t('bandCount', { count: rows.length })}</span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {t('previewLabel')}
            </span>
          </>
        }
        isFetching={query.isFetching}
        error={
          query.isError
            ? {
                title: t('loadErrorTitle'),
                description: t('loadErrorDescription'),
                retryLabel: t('retry'),
                preservedLabel: t('loadErrorPreserved'),
                onRetry: () => {
                  setRevision((value) => value + 1)
                },
              }
            : undefined
        }
        footerSummary={(table) => {
          const { pageIndex, pageSize } = table.getState().pagination
          return query.isPending
            ? t('loading')
            : t('resultRange', {
                start: rows.length ? pageIndex * pageSize + 1 : 0,
                end: Math.min((pageIndex + 1) * pageSize, rows.length),
                total: rows.length,
              })
        }}
        columns={tableColumns}
        data={rows}
        isLoading={query.isPending}
        emptyMessage={t('empty')}
        getRowId={(row) => row.id}
        onRowClick={(row) => router.push(`/payments/transactions/${row.original.id}`)}
        sorting={sorting}
        onSortingChange={setSorting}
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={setColumnVisibility}
        columnPinning={columnPinning}
        onColumnPinningChange={setColumnPinning}
        density={density}
        onDensityChange={setDensity}
        toolbar={{
          ...tableConfig,
          onReset: () => {
            reset()
            setAdvancedFilter(EMPTY_FILTER)
            setRowSelection({})
          },
          search: filters.search,
          onSearch: (value) => {
            setFilter('search', value)
            setRowSelection({})
          },
          filter,
          onFilter: (value) => {
            setAdvancedFilter(value)
            setRowSelection({})
          },
          sort,
          onSort: changeSort,
        }}
        bulkActions={[
          {
            label: t('bulkCallback'),
            icon: RefreshCwIcon,
            onSelect: (ids) =>
              setBulkRequest({
                action: 'callback',
                rows: rows.filter((row) => ids.includes(row.id)),
              }),
          },
          {
            label: t('bulkResync'),
            icon: RefreshCwIcon,
            onSelect: (ids) =>
              setBulkRequest({
                action: 'resync',
                rows: rows.filter((row) => ids.includes(row.id)),
              }),
          },
          {
            label: t('bulkCopy'),
            icon: CopyIcon,
            onSelect: (ids) =>
              setBulkRequest({
                action: 'copy',
                rows: rows.filter((row) => ids.includes(row.id)),
              }),
          },
          {
            label: table('exportSelectedCsv'),
            icon: DownloadIcon,
            onSelect: (ids) => downloadTransactionsCSV(rows.filter((row) => ids.includes(row.id))),
          },
        ]}
      />
      {bulkRequest && (
        <BulkActionDialog request={bulkRequest} onClose={() => setBulkRequest(null)} />
      )}
    </div>
  )
}
