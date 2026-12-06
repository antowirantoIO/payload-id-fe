'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { ExportCsvButton } from '@/components/shared/data-table/export-csv-button'
import { RecordTable } from '@/components/shared/data-table/record-table'
import { downloadFile } from '@/lib/download'
import type { Wallet, WalletMutation } from '../contracts'
import { walletMoney, walletStatementCsv } from '../model'
import { WalletStatus, walletDateFormatter } from './wallet-display'

const mutationTypes = [
  'SETTLEMENT_CREDIT',
  'WITHDRAWAL_HOLD',
  'ADJUSTMENT_CREDIT',
  'ADJUSTMENT_DEBIT',
  'WALLET_FROZEN',
  'WALLET_UNFROZEN',
  'SANDBOX_RESET',
] as const
const directions = ['CREDIT', 'DEBIT', 'HOLD', 'STATUS', 'RESET'] as const
const references = ['SETTLEMENT', 'WITHDRAWAL', 'ADJUSTMENT', 'WALLET', 'SANDBOX'] as const

function isKnown<T extends string>(values: readonly T[], value: string): value is T {
  return (values as readonly string[]).includes(value)
}

export function WalletHistoryTable({
  wallet,
  history,
}: {
  wallet: Wallet
  history: WalletMutation[]
}) {
  const t = useTranslations('wallets')
  const locale = useLocale()
  const columns = useMemo(() => {
    const typeLabel = (value: string) =>
      isKnown(mutationTypes, value) ? t(`mutationTypes.${value}`) : value
    const date = walletDateFormatter(locale)
    const money = (value: string) => walletMoney(locale, wallet.currency, value)
    const columns: ColumnDef<WalletMutation>[] = [
      {
        accessorKey: 'mutation_type',
        header: t('mutationType'),
        cell: ({ row: { original: entry } }) => (
          <div className="min-w-32 max-w-56 whitespace-normal">
            <p className="font-medium">{typeLabel(entry.mutation_type)}</p>
            {entry.description && (
              <p className="mt-1 wrap-anywhere text-muted-foreground">{entry.description}</p>
            )}
            <p
              className="mt-1 font-mono wrap-anywhere text-muted-foreground"
              title={t('mutationId')}
            >
              {entry.id}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'created_at',
        header: t('mutationTime'),
        cell: ({ row: { original: entry } }) => (
          <time dateTime={entry.created_at}>{date(entry.created_at)}</time>
        ),
      },
      {
        id: 'change',
        header: t('change'),
        cell: ({ row: { original: entry } }) => (
          <div className="space-y-1 tabular-nums">
            <p className="text-muted-foreground">
              {isKnown(directions, entry.direction)
                ? t(`directions.${entry.direction}`)
                : entry.direction}
            </p>
            {entry.status_before && entry.status_after ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span>{t(`statuses.${entry.status_before}`)}</span>
                <span aria-hidden="true">→</span>
                <WalletStatus status={entry.status_after} />
              </div>
            ) : (
              <p className="font-medium">{money(entry.amount)}</p>
            )}
          </div>
        ),
      },
      ...(['balance', 'hold'] as const).map((field): ColumnDef<WalletMutation> => ({
        id: field,
        header: t(field === 'balance' ? 'balance' : 'hold_balance'),
        cell: ({ row: { original: entry } }) => (
          <dl className="space-y-1 tabular-nums">
            <div className="flex gap-2">
              <dt className="text-muted-foreground">{t('before')}</dt>
              <dd>{money(entry[`${field}_before`])}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-muted-foreground">{t('after')}</dt>
              <dd className="font-medium">{money(entry[`${field}_after`])}</dd>
            </div>
          </dl>
        ),
      })),
      {
        accessorKey: 'reference_type',
        header: t('mutationReference'),
        cell: ({ row: { original: entry } }) => (
          <div className="min-w-32 max-w-44 whitespace-normal">
            <p>
              {(isKnown(references, entry.reference_type)
                ? t(`referenceTypes.${entry.reference_type}`)
                : entry.reference_type) || t('absent')}
            </p>
            {entry.reference_id && (
              <p
                className="mt-1 font-mono wrap-anywhere text-muted-foreground"
                title={t('referenceId')}
              >
                {entry.reference_id}
              </p>
            )}
          </div>
        ),
      },
    ]
    return columns
  }, [t, locale, wallet.currency])

  return (
    <RecordTable
      title={t('history')}
      description={t('historyDescription')}
      columns={columns}
      data={history}
      getRowId={(entry) => entry.id}
      sortBy="created_at"
      emptyMessage={t('emptyHistory')}
      actions={
        <ExportCsvButton
          label={t('exportStatement')}
          disabled={!history.length}
          onClick={() =>
            downloadFile(walletStatementCsv(wallet, history), `wallet-statement-${wallet.id}.csv`)
          }
        />
      }
    />
  )
}
