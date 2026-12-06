'use client'

import type {
  ColumnDef,
  RowSelectionState,
  SortingState,
  VisibilityState,
} from '@tanstack/react-table'
import { Copy, Download } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { useRouter } from '@/i18n/navigation'
import type { WorkspaceProfile } from '@/lib/auth/workspace'
import { downloadFile } from '@/lib/download'
import type { Payout, PayoutFilters } from '../contracts'
import { usePayoutWorkspace } from '../hooks/use-payout-workspace'
import { payoutAccess } from '../lib/access'
import { exportPayoutsCsv } from '../lib/export'
import { filterPayouts } from '../lib/mock'
import { comparePayoutDecimals, maskAccountNumber } from '../lib/model'
import {
  payoutDefaultPinning,
  payoutDefaultSorting,
  payoutDefaultVisibility,
} from '../lib/table-config'

import { payoutStatusTone as statusTone } from './payout-status'

const emptyRows: Payout[] = []
const payoutHref = (id: string) => `/payouts/transactions/${encodeURIComponent(id)}`

export function PayoutsPage({ profile }: { profile: WorkspaceProfile }) {
  const t = useTranslations('payouts')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [sorting, setSorting] = useState<SortingState>(payoutDefaultSorting)
  const [visibility, setVisibility] = useState<VisibilityState>(payoutDefaultVisibility)
  const [pinning, setPinning] = useState(payoutDefaultPinning)
  const [density, setDensity] = useState<'compact' | 'normal' | 'comfortable'>('normal')
  const access = useMemo(() => payoutAccess(profile), [profile])
  const query = usePayoutWorkspace(profile.id)
  const rows = query.data ?? emptyRows
  const filters: PayoutFilters = useMemo(() => ({ search }), [search])
  const visible = useMemo(() => {
    const filtered = applyTableFilter(
      filterPayouts(rows, filters, access.scope),
      filter,
      (row, field) => {
        if (field === 'merchant.name') return row.merchant?.name
        if (field === 'payout_detail.destination_bank_code')
          return row.payout_detail?.destination_bank_code
        return row[field as keyof Payout]
      },
    )
    const sort = sorting[0]
    if (!sort) return filtered
    return [...filtered].sort((left, right) => {
      const a = sort.id === 'amount' ? left.amount : String(left[sort.id as keyof Payout] ?? '')
      const b = sort.id === 'amount' ? right.amount : String(right[sort.id as keyof Payout] ?? '')
      const result =
        sort.id === 'amount'
          ? comparePayoutDecimals(String(a), String(b))
          : String(a).localeCompare(String(b), undefined, { numeric: true })
      return sort.desc ? -result : result
    })
  }, [access.scope, filter, filters, rows, sorting])
  const fields = [
    {
      id: 'status',
      label: t('status'),
      type: 'enum' as const,
      options: Object.keys(statusTone).map((value) => ({ value, label: t(value) })),
    },
    {
      id: 'environment',
      label: t('environment'),
      type: 'enum' as const,
      options: ['SANDBOX', 'LIVE'].map((value) => ({ value, label: t(value) })),
    },
    { id: 'amount', label: t('amount'), type: 'number' as const },
    { id: 'created_at', label: t('created'), type: 'date' as const, includeTime: true },
    { id: 'platform_reference_id', label: t('reference'), type: 'text' as const },
    { id: 'external_id', label: t('externalId'), type: 'text' as const },
    { id: 'merchant.name', label: t('merchant'), type: 'text' as const },
    { id: 'payout_detail.destination_bank_code', label: t('bank'), type: 'text' as const },
  ]
  const columns: ColumnDef<Payout>[] = [
    {
      accessorKey: 'platform_reference_id',
      header: t('reference'),
      size: 220,
      meta: { label: t('reference') },
      cell: ({ row }) => (
        <RecordDetailLink href={payoutHref(row.original.id)}>
          {row.original.platform_reference_id}
        </RecordDetailLink>
      ),
    },
    {
      accessorKey: 'created_at',
      header: t('created'),
      size: 200,
      meta: { label: t('created') },
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm tabular-nums">
          {new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'UTC',
          }).format(new Date(row.original.created_at))}
        </span>
      ),
    },
    {
      accessorKey: 'merchant.name',
      header: t('merchant'),
      size: 170,
      meta: { label: t('merchant') },
      cell: ({ row }) => <span>{row.original.merchant?.name ?? t('masked')}</span>,
    },
    {
      accessorKey: 'payout_detail.destination_account_name',
      header: t('recipient'),
      size: 190,
      meta: { label: t('recipient') },
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {row.original.payout_detail.destination_account_name}
        </span>
      ),
    },
    {
      accessorKey: 'payout_detail.destination_bank_name',
      header: t('bank'),
      size: 180,
      meta: { label: t('bank') },
      cell: ({ row }) => (
        <span>
          {row.original.payout_detail.destination_bank_name ??
            row.original.payout_detail.destination_bank_code ??
            t('masked')}
        </span>
      ),
    },
    {
      id: 'destination_account_number_masked',
      accessorFn: (row) => maskAccountNumber(row.payout_detail.destination_account_number),
      header: t('account'),
      size: 155,
      meta: { label: t('account') },
      cell: ({ row }) => (
        <span className="font-mono text-xs">
          {maskAccountNumber(row.original.payout_detail.destination_account_number)}
        </span>
      ),
    },
    {
      accessorKey: 'payout_detail.payout_method',
      header: t('method'),
      size: 155,
      meta: { label: t('method') },
      cell: ({ row }) => (
        <span className="text-sm">{row.original.payout_detail.payout_method}</span>
      ),
    },
    {
      accessorKey: 'payout_detail.transfer_channel',
      header: t('transferChannel'),
      size: 160,
      meta: { label: t('transferChannel') },
      cell: ({ row }) => (
        <span>{row.original.payout_detail.transfer_channel ?? t('notProvided')}</span>
      ),
    },
    {
      accessorKey: 'payout_detail.source',
      header: t('source'),
      size: 140,
      meta: { label: t('source') },
      cell: ({ row }) => <span>{row.original.payout_detail.source}</span>,
    },
    {
      accessorKey: 'status',
      header: t('status'),
      size: 165,
      meta: { label: t('status') },
      cell: ({ row }) => (
        <SemanticStatus label={t(row.original.status)} tone={statusTone[row.original.status]} />
      ),
    },
    {
      accessorKey: 'amount',
      header: t('amount'),
      size: 185,
      meta: { label: t('amount') },
      sortingFn: (a, b) => comparePayoutDecimals(a.original.amount, b.original.amount),
      cell: ({ row }) => (
        <span className="block whitespace-nowrap text-right text-sm font-medium tabular-nums">
          {new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: row.original.currency,
            maximumFractionDigits: 2,
          }).format(Number(row.original.amount))}
        </span>
      ),
    },
  ]
  function handleExport(exportRows: Payout[]) {
    downloadFile(exportPayoutsCsv(exportRows), 'payout-transactions.csv')
  }
  function resetFilters() {
    setSearch('')
    setFilter(EMPTY_FILTER)
    setSelection({})
  }
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        refresh={{ disabled: query.isFetching, onClick: () => void query.refetch() }}
        exportCsv={{ disabled: !visible.length, onClick: () => handleExport(visible) }}
        create={
          access.canCreate
            ? { label: t('create'), onClick: () => router.push('/payouts/create') }
            : undefined
        }
      />
      <TableWorkspace
        label={t('title')}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        error={
          query.isError
            ? {
                title: t('error'),
                description: t('error'),
                preservedLabel: t('workspaceNotice'),
                retryLabel: t('retry'),
                onRetry: () => {
                  void query.refetch()
                },
              }
            : undefined
        }
        columns={columns}
        data={visible}
        getRowId={(row) => row.id}
        emptyMessage={t('empty')}
        rowSelection={selection}
        onRowSelectionChange={setSelection}
        sorting={sorting}
        onSortingChange={setSorting}
        columnVisibility={visibility}
        onColumnVisibilityChange={setVisibility}
        columnPinning={pinning}
        onColumnPinningChange={setPinning}
        density={density}
        onDensityChange={setDensity}
        onRowClick={(row) => router.push(payoutHref(row.original.id))}
        footerSummary={(table) =>
          t('resultRange', {
            start: visible.length
              ? table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1
              : 0,
            end: Math.min(
              (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
              visible.length,
            ),
            total: visible.length,
          })
        }
        selectionLabel={t('selectedRows')}
        bulkBarVariant="soft"
        toolbar={{
          search,
          onSearch: (value) => {
            setSearch(value)
            setSelection({})
          },
          filter,
          onFilter: (value) => {
            setFilter(value)
            setSelection({})
          },
          sort:
            sorting.length === 1
              ? sorting[0].id === 'created_at'
                ? sorting[0].desc
                  ? 'newest'
                  : 'oldest'
                : sorting[0].desc
                  ? 'amount_desc'
                  : 'amount_asc'
              : 'custom',
          onSort: (value) =>
            setSorting(
              value === 'oldest'
                ? [{ id: 'created_at', desc: false }]
                : value === 'amount_desc'
                  ? [{ id: 'amount', desc: true }]
                  : value === 'amount_asc'
                    ? [{ id: 'amount', desc: false }]
                    : [{ id: 'created_at', desc: true }],
            ),
          onReset: resetFilters,
          fields,
          quickFields: ['status'],
          sortOptions: [
            { value: 'newest', label: t('newest') },
            { value: 'oldest', label: t('oldest') },
            { value: 'amount_desc', label: t('amountHigh') },
            { value: 'amount_asc', label: t('amountLow') },
          ],
          searchLabel: t('search'),
          searchPlaceholder: t('searchPlaceholder'),
        }}
        bulkActions={[
          {
            label: table('exportSelectedCsv'),
            icon: Download,
            onSelect: (ids) => handleExport(visible.filter((row) => ids.includes(row.id))),
          },
          {
            label: t('bulkCopy'),
            icon: Copy,
            onSelect: async (ids) => {
              await navigator.clipboard.writeText(
                visible
                  .filter((row) => ids.includes(row.id))
                  .map((row) => row.platform_reference_id)
                  .join('\n'),
              )
            },
          },
        ]}
      />
    </div>
  )
}
