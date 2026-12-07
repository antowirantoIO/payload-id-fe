'use client'

import type { ColumnDef, SortingState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { EMPTY_FILTER, type FieldConfig } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { useRouter } from '@/i18n/navigation'
import { downloadFile } from '@/lib/download'
import { useResellers } from './api'
import { type Reseller, resellerHref, statuses, tiers } from './contracts'
import { resellerCsv } from './model'
import { ResellerStatus } from './status'

export function ResellerDirectory({ canCreate }: { canCreate: boolean }) {
  const t = useTranslations('resellers')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const query = useResellers()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState(EMPTY_FILTER)
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const [sorting, setSorting] = useState<SortingState>([{ id: 'created_at', desc: true }])
  const text = search.trim().toLowerCase()
  const rows = applyTableFilter(
    (query.data ?? []).filter((row) =>
      [row.name, row.code, row.domain, row.contact_email].some((value) =>
        value?.toLowerCase().includes(text),
      ),
    ),
    filter,
  )
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  const columns: ColumnDef<Reseller>[] = [
    {
      accessorKey: 'code',
      header: t('fields.code'),
      cell: ({ row }) => (
        <RecordDetailLink href={resellerHref(row.original.id)}>
          {row.original.code}
        </RecordDetailLink>
      ),
    },
    { accessorKey: 'name', header: t('fields.name') },
    {
      accessorKey: 'status',
      header: t('fields.status'),
      cell: ({ row }) => <ResellerStatus status={row.original.status} />,
    },
    { accessorKey: 'tier', header: t('fields.tier') },
    { accessorKey: 'contact_email', header: t('fields.contact_email') },
    {
      accessorKey: 'created_at',
      header: t('fields.created_at'),
      cell: ({ row }) => date.format(new Date(row.original.created_at)),
    },
  ]
  const fields: FieldConfig[] = [
    {
      id: 'status',
      type: 'enum',
      label: t('fields.status'),
      options: statuses.map((value) => ({ value, label: t(`statuses.${value}`) })),
    },
    {
      id: 'tier',
      type: 'enum',
      label: t('fields.tier'),
      options: tiers.map((value) => ({ value, label: value })),
    },
    { id: 'created_at', type: 'date', label: t('fields.created_at') },
  ]
  const reset = () => {
    setSearch('')
    setFilter(EMPTY_FILTER)
  }
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        create={
          canCreate
            ? { label: t('add'), onClick: () => router.push('/resellers/create') }
            : undefined
        }
        refresh={{ disabled: query.isFetching, onClick: () => void query.refetch() }}
        exportCsv={{
          disabled: !rows.length || query.isError,
          onClick: () =>
            downloadFile(resellerCsv(rows), 'resellers.csv', 'text/csv;charset=utf-8;'),
        }}
      />
      <TableWorkspace
        label={t('title')}
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        density={density}
        onDensityChange={setDensity}
        sorting={sorting}
        onSortingChange={setSorting}
        emptyMessage={t('empty')}
        error={
          query.isError
            ? {
                title: t('loadError'),
                description: t('tryAgain'),
                retryLabel: table('refreshData'),
                preservedLabel: t('filtersPreserved'),
                onRetry: () => void query.refetch(),
              }
            : undefined
        }
        toolbar={{
          search,
          onSearch: setSearch,
          searchLabel: t('search'),
          searchPlaceholder: t('search'),
          filter,
          onFilter: setFilter,
          fields,
          quickFields: ['status', 'tier'],
          onReset: reset,
          sort:
            sorting[0]?.id === 'created_at' ? (sorting[0].desc ? 'newest' : 'oldest') : 'custom',
          onSort: (value) => setSorting([{ id: 'created_at', desc: value === 'newest' }]),
          sortOptions: [
            { value: 'newest', label: t('newest') },
            { value: 'oldest', label: t('oldest') },
          ],
        }}
      />
    </div>
  )
}
