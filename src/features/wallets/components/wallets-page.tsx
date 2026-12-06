'use client'

import type { SortingState, VisibilityState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { useRouter } from '@/i18n/navigation'
import { downloadFile } from '@/lib/download'
import { type Wallet, walletStatuses } from '../contracts'
import { balanceFields, searchWallets, walletDetailHref } from '../model'
import { WalletBalanceCards } from './wallet-balance-cards'
import { walletColumns } from './wallet-columns'
import { useWallets } from './wallet-provider'

const sorts = {
  newest: [{ id: 'updated_at', desc: true }],
  oldest: [{ id: 'updated_at', desc: false }],
  highestBalance: [{ id: 'available_balance', desc: true }],
} satisfies Record<string, SortingState>

function walletCsv(rows: Wallet[]) {
  const fields = [
    'wallet_id',
    'merchant_code',
    'tenant_code',
    'currency',
    'status',
    ...balanceFields,
    'updated_at',
    'data_source',
  ]
  const data = rows.map((row) => [
    row.id,
    row.merchant?.code ?? '',
    row.tenant?.code ?? '',
    row.currency,
    row.status,
    ...balanceFields.map((key) => row[key]),
    row.updated_at,
    'DEMO',
  ])
  return [fields, ...data]
    .map((line) => line.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
    .join('\r\n')
}

export function WalletsPage() {
  const { wallets, canManage } = useWallets()
  const t = useTranslations('wallets')
  const locale = useLocale()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [sorting, setSorting] = useState<SortingState>(sorts.newest)
  const [visibility, setVisibility] = useState<VisibilityState>({ updated_at: false })
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const columns = useMemo(() => walletColumns(t, locale, canManage), [t, locale, canManage])
  const rows = useMemo(
    () => applyTableFilter(searchWallets(wallets, search), filter),
    [wallets, search, filter],
  )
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

  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        exportCsv={{
          disabled: !rows.length,
          onClick: () => downloadFile(walletCsv(rows), 'wallets-demo.csv'),
        }}
      />
      <WalletBalanceCards rows={rows} />
      <TableWorkspace
        label={t('title')}
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        onRowClick={({ original }) => {
          if (original.merchant) router.push(walletDetailHref(original.merchant.id))
        }}
        sorting={sorting}
        onSortingChange={setSorting}
        columnVisibility={visibility}
        onColumnVisibilityChange={setVisibility}
        density={density}
        onDensityChange={setDensity}
        emptyMessage={t(wallets.length ? 'noMatches' : 'empty')}
        toolbar={{
          search,
          onSearch: setSearch,
          searchLabel: t('search'),
          searchPlaceholder: t('searchPlaceholder'),
          filter,
          onFilter: setFilter,
          onReset: () => {
            setSearch('')
            setFilter(EMPTY_FILTER)
          },
          fields: [
            {
              id: 'status',
              label: t('status'),
              type: 'enum',
              options: walletStatuses.map((value) => ({ value, label: t(`statuses.${value}`) })),
            },
            {
              id: 'currency',
              label: t('currency'),
              type: 'enum',
              options: [...new Set(wallets.map((row) => row.currency))].map((value) => ({
                value,
                label: value,
              })),
            },
            { id: 'last_mutation_at', label: t('lastMutation'), type: 'date' },
            { id: 'created_at', label: t('createdAt'), type: 'date' },
          ],
          quickFields: ['status'],
          sort,
          sortOptions,
          onSort: (value) => {
            if (Object.hasOwn(sorts, value)) setSorting(sorts[value as keyof typeof sorts])
          },
        }}
      />
    </div>
  )
}
