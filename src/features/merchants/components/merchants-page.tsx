'use client'

import { DownloadIcon, RefreshCwIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { useRouter } from '@/i18n/navigation'
import { downloadFile } from '@/lib/download'
import { useMerchantWorkspace } from '../hooks/use-merchant-workspace'
import { useMerchants } from '../hooks/use-merchants'
import {
  canTransition,
  exportMerchants,
  filterMerchants,
  type Merchant,
  type MerchantStatus,
} from '../lib/model'
import { buildMerchantFields, buildMerchantSortOptions } from '../lib/table-config'
import { buildMerchantColumns } from './merchant-columns'
import { MerchantStatusDialog } from './merchant-status-dialog'

function download(rows: Merchant[]) {
  downloadFile(exportMerchants(rows), 'merchants.csv', 'text/csv;charset=utf-8;')
}

export function MerchantsPage() {
  const t = useTranslations('merchants')
  const table = useTranslations('table')
  const columns = useMemo(() => buildMerchantColumns(t), [t])
  const fields = useMemo(() => buildMerchantFields(t), [t])
  const sortOptions = useMemo(() => buildMerchantSortOptions(t), [t])
  const query = useMerchants()
  const rows = query.data ?? []
  const router = useRouter()
  const {
    search,
    setSearch,
    filter,
    setFilter,
    selection,
    setSelection,
    sorting,
    setSorting,
    visibility,
    setVisibility,
    pinning,
    setPinning,
    density,
    setDensity,
    notice,
    setNotice,
    change,
    setChange,
    sort,
    resetFilters,
  } = useMerchantWorkspace()
  const filtered = useMemo(
    () =>
      applyTableFilter(
        filterMerchants(rows, search, '', '', '', '').map((row) => ({
          ...row,
          environment: row.is_sandbox ? 'sandbox' : 'production',
        })),
        filter,
      ),
    [rows, search, filter],
  )
  const bulkChange = (ids: string[], status: MerchantStatus) => {
    const targets = filtered.filter((row) => ids.includes(row.id))
    if (!canTransition(targets, status)) {
      setNotice(t('unavailable'))
      return
    }
    setChange({ ids, status })
  }
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('subtitle')}
        refresh={{ disabled: query.isFetching, onClick: () => void query.refetch() }}
        exportCsv={{
          disabled: !filtered.length || query.isError || query.isPending,
          onClick: () => download(filtered),
        }}
        create={{ label: t('addMerchant'), onClick: () => router.push('/merchants/create') }}
      />
      <TableWorkspace
        label={t('title')}
        notice={notice}
        columns={columns}
        data={filtered}
        getRowId={(row) => row.id}
        density={density}
        onDensityChange={setDensity}
        columnPinning={pinning}
        onColumnPinningChange={setPinning}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        sorting={sorting}
        onSortingChange={setSorting}
        rowSelection={selection}
        onRowSelectionChange={setSelection}
        columnVisibility={visibility}
        onColumnVisibilityChange={setVisibility}
        onRowClick={(row) => router.push(`/merchants/${row.original.id}`)}
        emptyMessage={t('empty')}
        error={
          query.isError
            ? {
                title: t('loadErrorTitle'),
                description: t('loadErrorDescription'),
                retryLabel: t('retry'),
                preservedLabel: t('preserved'),
                onRetry: () => void query.refetch(),
              }
            : undefined
        }
        footerSummary={(table) => {
          const { pageIndex, pageSize } = table.getState().pagination
          return query.isPending
            ? t('loading')
            : t('resultRange', {
                start: filtered.length ? pageIndex * pageSize + 1 : 0,
                end: Math.min((pageIndex + 1) * pageSize, filtered.length),
                total: filtered.length,
              })
        }}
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
          fields,
          quickFields: ['status', 'tier'],
          sortOptions,
          searchLabel: t('search'),
          searchPlaceholder: t('searchPlaceholder'),
          sort,
          onSort: (value) => {
            if (value === 'custom') return
            setSorting([
              {
                id: value.startsWith('name') ? 'name' : 'created_at',
                desc: value === 'newest' || value === 'name_desc',
              },
            ])
          },
          onReset: resetFilters,
        }}
        bulkActions={[
          {
            label: table('exportSelectedCsv'),
            icon: DownloadIcon,
            onSelect: (ids) => download(filtered.filter((row) => ids.includes(row.id))),
          },
          ...(['ACTIVE', 'SUSPENDED', 'TERMINATED'] as const).map((status) => ({
            label:
              status === 'ACTIVE'
                ? t('activate')
                : status === 'SUSPENDED'
                  ? t('suspend')
                  : t('terminate'),
            icon: RefreshCwIcon,
            onSelect: (ids: string[]) => bulkChange(ids, status),
          })),
        ]}
      />
      {change && (
        <MerchantStatusDialog
          ids={change.ids}
          status={change.status}
          onClose={() => setChange(null)}
          onComplete={(message) => {
            setNotice(message ?? t('updated'))
            setChange(null)
            setSelection({})
          }}
        />
      )}
    </div>
  )
}
