'use client'

import { useQuery } from '@tanstack/react-query'
import type {
  ColumnPinningState,
  PaginationState,
  RowSelectionState,
  SortingState,
  VisibilityState,
} from '@tanstack/react-table'
import { CopyIcon, DownloadIcon, RefreshCwIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import { EMPTY_FILTER } from '@/components/shared/data-table/filters'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { InputField } from '@/components/shared/form/fields'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useRouter } from '@/i18n/navigation'
import { transactionListInput } from '../contracts'
import { useTransactionTableConfig } from '../hooks/use-transaction-table-config'
import { downloadTransactionsCSV } from '../lib/download'
import { transactionFormatters } from '../lib/format'
import { emptyExtraFilters, transactionListParams } from '../lib/list-params'
import { transactionQueryOptions } from '../lib/query-options'
import { transactionSorting, transactionSortLabel } from '../lib/sorting'
import { defaultVisibility } from '../lib/views'
import { BulkActionDialog, type BulkRequest } from './bulk-action-dialog'
import { createTransactionColumns } from './transaction-columns'

export function TransactionsPage({ scope }: { scope: string }) {
  const tableConfig = useTransactionTableConfig()
  const t = useTranslations('transactions')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [filter, setFilter] = useState(EMPTY_FILTER)
  const [extra, setExtra] = useState(emptyExtraFilters)
  const [sorting, setSorting] = useState<SortingState>(() => transactionSorting('newest'))
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const [density, setDensity] = useState<'compact' | 'normal' | 'comfortable'>('normal')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(defaultVisibility)
  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>({
    left: ['select', 'platform_reference_id'],
    right: [],
  })
  const [bulkRequest, setBulkRequest] = useState<BulkRequest | null>(null)
  const waiting = search.trim() !== appliedSearch
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setAppliedSearch(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search, waiting])

  const params = transactionListParams(
    pagination.pageIndex + 1,
    pagination.pageSize,
    appliedSearch,
    filter,
    extra,
    sorting,
  )
  const query = useQuery({ ...transactionQueryOptions(scope, params), enabled: !waiting })
  const data = waiting ? undefined : query.data
  const rows = data?.data ?? []
  const meta = data?.pagination
  const loading = waiting || query.isPending
  const tableColumns = useMemo(
    () => createTransactionColumns({ t, ...transactionFormatters(locale) }),
    [t, locale],
  )
  function resetPage() {
    setPagination((value) => ({ ...value, pageIndex: 0 }))
    setRowSelection({})
  }

  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        refresh={{
          disabled: waiting || query.isFetching,
          onClick: () => {
            setRowSelection({})
            void query.refetch()
          },
        }}
        exportCsv={{
          label: t('exportPage'),
          disabled: !rows.length || query.isError || loading,
          onClick: () => downloadTransactionsCSV(rows),
        }}
      />
      <TableWorkspace
        label={t('title')}
        summaryBand={
          <span>
            {loading ? t('loading') : meta ? t('bandCount', { count: meta.total_items }) : null}
          </span>
        }
        isFetching={query.isFetching}
        error={
          !waiting && query.isError
            ? {
                title: t('loadErrorTitle'),
                description: t('loadErrorDescription'),
                retryLabel: t('retry'),
                preservedLabel: t('loadErrorPreserved'),
                onRetry: () => void query.refetch(),
              }
            : undefined
        }
        footerSummary={
          loading
            ? t('loading')
            : meta
              ? t('resultRange', {
                  start: rows.length ? pagination.pageIndex * pagination.pageSize + 1 : 0,
                  end: rows.length ? pagination.pageIndex * pagination.pageSize + rows.length : 0,
                  total: meta.total_items,
                })
              : undefined
        }
        columns={tableColumns}
        sorting={sorting}
        onSortingChange={(update) => {
          setSorting((current) =>
            (typeof update === 'function' ? update(current) : update).slice(0, 5),
          )
          resetPage()
        }}
        data={rows}
        isLoading={loading}
        emptyMessage={t('empty')}
        getRowId={(row) => row.id}
        onRowClick={(row) => router.push(`/payments/transactions/${row.original.id}`)}
        pagination={pagination}
        pageCount={meta?.total_pages ?? 0}
        pageSizeOptions={[10, 20, 50, 100]}
        onPaginationChange={(updater) => {
          setPagination((current) => {
            const next = typeof updater === 'function' ? updater(current) : updater
            return next.pageSize === current.pageSize ? next : { ...next, pageIndex: 0 }
          })
          setRowSelection({})
        }}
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
          sort: transactionSortLabel(sorting),
          onSort: (value) => {
            if (value === 'custom') return
            setSorting(transactionSorting(value))
            resetPage()
          },
          extraFiltersActive: Object.values(extra).some(Boolean),
          extraFilters: (
            <ExtraFilters
              value={extra}
              onApply={(value) => {
                setExtra(value)
                resetPage()
              }}
            />
          ),
          onReset: () => {
            setSearch('')
            setAppliedSearch('')
            setFilter(EMPTY_FILTER)
            setExtra(emptyExtraFilters)
            resetPage()
          },
          search,
          searchLabel: t('search'),
          searchPlaceholder: t('searchPlaceholder'),
          searchMaxLength: 4000,
          onSearch: (value) => {
            setSearch(value)
            resetPage()
          },
          filter,
          onFilter: (value) => {
            setFilter(value)
            resetPage()
          },
        }}
        bulkActions={
          query.isError || loading
            ? []
            : [
                ...(['callback', 'resync'] as const).map((action) => ({
                  label: t(action === 'callback' ? 'bulkCallback' : 'bulkResync'),
                  icon: RefreshCwIcon,
                  onSelect: (ids: string[]) =>
                    setBulkRequest({ action, rows: rows.filter((row) => ids.includes(row.id)) }),
                })),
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
                  onSelect: (ids) =>
                    downloadTransactionsCSV(rows.filter((row) => ids.includes(row.id))),
                },
              ]
        }
      />
      {bulkRequest && (
        <BulkActionDialog request={bulkRequest} onClose={() => setBulkRequest(null)} />
      )}
    </div>
  )
}

function ExtraFilters({
  value,
  onApply,
}: {
  value: typeof emptyExtraFilters
  onApply: (value: typeof emptyExtraFilters) => void
}) {
  const t = useTranslations('transactions')
  const [open, setOpen] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const active = Object.values(value).filter(Boolean).length
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setInvalid(false)
      }}
    >
      <DialogTrigger className="rounded-full border bg-card px-3 text-sm h-[38px] hover:bg-muted">
        {t('moreFilters')}
        {active ? ` (${active})` : ''}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('moreFilters')}</DialogTitle>
          <DialogDescription>{t('moreFiltersHint')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const next = {
              channel_code: String(form.get('channel_code')).trim(),
              amount_min: String(form.get('amount_min')).trim(),
              amount_max: String(form.get('amount_max')).trim(),
            }
            const valid = transactionListInput.safeParse(
              Object.fromEntries(Object.entries(next).filter(([, item]) => item)),
            )
            setInvalid(!valid.success)
            if (valid.success) {
              onApply(next)
              setOpen(false)
            }
          }}
        >
          <InputField
            name="channel_code"
            label={t('channelCode')}
            defaultValue={value.channel_code}
            maxLength={100}
          />
          <InputField
            name="amount_min"
            label={t('minimum')}
            defaultValue={value.amount_min}
            inputMode="decimal"
            maxLength={64}
          />
          <InputField
            name="amount_max"
            label={t('maximum')}
            defaultValue={value.amount_max}
            inputMode="decimal"
            maxLength={64}
          />
          {invalid && (
            <p role="alert" className="text-sm text-destructive">
              {t('invalidAmounts')}
            </p>
          )}
          <DialogFooter>
            <Button type="submit">{t('applyFilters')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
