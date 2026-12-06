import type { ColumnDef } from '@tanstack/react-table'
import type { useTranslations } from 'next-intl'
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import type { Wallet } from '../contracts'
import { balanceFields, compareWalletBalances, walletDetailHref, walletMoney } from '../model'
import { WalletActions } from './wallet-actions'
import { walletDateFormatter, WalletStatus } from './wallet-display'

export function walletColumns(
  t: ReturnType<typeof useTranslations<'wallets'>>,
  locale: string,
  canManage: boolean,
): ColumnDef<Wallet>[] {
  const date = walletDateFormatter(locale)
  const columns: ColumnDef<Wallet>[] = [
    {
      id: 'merchant',
      accessorFn: (row) => row.merchant?.name,
      size: 196,
      enableHiding: false,
      meta: { label: t('merchant') },
      cell: ({
        row: {
          original: { merchant },
        },
      }) =>
        merchant ? (
          <div>
            <RecordDetailLink href={walletDetailHref(merchant.id)}>
              {merchant.code}
            </RecordDetailLink>
            <p className="pb-0.5 text-xs text-muted-foreground">{merchant.name}</p>
          </div>
        ) : (
          t('absent')
        ),
    },
    ...(canManage
      ? [
          {
            id: 'actions',
            size: 92,
            enableSorting: false,
            enableHiding: false,
            meta: { label: t('actions') },
            cell: ({ row }) => <WalletActions wallet={row.original} compact />,
          } satisfies ColumnDef<Wallet>,
        ]
      : []),
    {
      id: 'tenant',
      accessorFn: (row) => row.tenant?.name,
      size: 150,
      meta: { label: t('tenant') },
      cell: ({ row }) => row.original.tenant?.name ?? t('absent'),
    },
    {
      accessorKey: 'status',
      size: 112,
      meta: { label: t('status') },
      cell: ({ row }) => <WalletStatus status={row.original.status} />,
    },
    ...balanceFields.map((key): ColumnDef<Wallet> => ({
      accessorKey: key,
      size: 166,
      meta: { label: t(key) },
      sortingFn: (a, b) => compareWalletBalances(a.original[key], b.original[key]),
      cell: ({ row }) => (
        <span className="block text-right font-medium whitespace-nowrap tabular-nums">
          {walletMoney(locale, row.original.currency, row.original[key])}
        </span>
      ),
    })),
    {
      id: 'last_mutation_at',
      size: 188,
      meta: { label: t('lastMutation') },
      sortUndefined: 'last',
      accessorFn: (row) => row.last_mutation_at ?? undefined,
      cell: ({ row }) =>
        row.original.last_mutation_at ? date(row.original.last_mutation_at) : t('absent'),
    },
    {
      accessorKey: 'updated_at',
      size: 180,
      meta: { label: t('updatedAt') },
      cell: ({ row }) => date(row.original.updated_at),
    },
  ]
  for (const column of columns) {
    column.header = ({ column: tableColumn }) => (
      <DataTableColumnHeader column={tableColumn} title={column.meta?.label ?? ''} />
    )
  }
  return columns
}
