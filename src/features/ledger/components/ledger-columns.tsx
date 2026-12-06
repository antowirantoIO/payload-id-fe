import type { ColumnDef } from '@tanstack/react-table'
import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react'
import type { useTranslations } from 'next-intl'
import { DataTableColumnHeader } from '@/components/shared/data-table/data-table-column-header'
import { RecordDetailLink } from '@/components/shared/record-page-header'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { compareDecimals, formatDecimalMoney } from '@/lib/decimal-money'
import { journalHref, type LedgerJournal } from '../model'
import { ledgerDateFormatter, referenceTypeLabel } from './ledger-display'

export function ledgerColumns(
  t: ReturnType<typeof useTranslations<'ledger'>>,
  locale: string,
  expanded: Set<string>,
  toggle: (id: string) => void,
): ColumnDef<LedgerJournal>[] {
  const date = ledgerDateFormatter(locale)
  const columns: ColumnDef<LedgerJournal>[] = [
    {
      accessorKey: 'id',
      size: 260,
      enableHiding: false,
      meta: { label: t('journal') },
      cell: ({ row: { original: journal } }) => {
        const open = expanded.has(journal.id)
        const Icon = open ? ChevronDownIcon : ChevronRightIcon
        return (
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-expanded={open}
              aria-label={t(open ? 'collapse' : 'expand', { id: journal.id })}
              onClick={() => toggle(journal.id)}
            >
              <Icon aria-hidden="true" />
            </Button>
            <div className="min-w-0 wrap-anywhere">
              <RecordDetailLink href={journalHref(journal.id)}>{journal.id}</RecordDetailLink>
              <p className="text-muted-foreground">
                {t('matchedLines', { matched: journal.matched, total: journal.lines.length })}
              </p>
            </div>
          </div>
        )
      },
    },
    {
      id: 'posted_at',
      accessorFn: (row) => row.entry.posted_at,
      size: 175,
      meta: { label: t('postedAt') },
      cell: ({ row }) => (
        <time dateTime={row.original.entry.posted_at}>{date(row.original.entry.posted_at)}</time>
      ),
    },
    ...(['debit', 'credit'] as const).map((side): ColumnDef<LedgerJournal> => ({
      accessorKey: side,
      size: 165,
      meta: { label: t(side === 'debit' ? 'debitTotal' : 'creditTotal') },
      sortingFn: (a, b) => compareDecimals(a.original[side], b.original[side]),
      cell: ({ row }) => (
        <span className="block text-right font-medium whitespace-nowrap tabular-nums">
          {formatDecimalMoney(locale, row.original.entry.currency, row.original[side])}
        </span>
      ),
    })),
    {
      id: 'reference_type',
      accessorFn: (row) => row.entry.reference_type,
      size: 150,
      meta: { label: t('referenceType') },
      cell: ({ row }) => {
        const entry = row.original.entry
        return (
          <div>
            {referenceTypeLabel(t, entry.reference_type)}
            {entry.source_href && (
              <Link
                href={entry.source_href}
                className="block font-medium text-primary hover:underline"
              >
                {t('openTransaction')}
              </Link>
            )}
          </div>
        )
      },
    },
    {
      id: 'merchant',
      accessorFn: (row) => row.entry.merchant?.name,
      size: 160,
      meta: { label: t('merchant') },
      cell: ({ row }) => row.original.entry.merchant?.name ?? t('absent'),
    },
    {
      id: 'tenant',
      accessorFn: (row) => row.entry.tenant?.name,
      size: 155,
      meta: { label: t('tenant') },
      cell: ({ row }) => row.original.entry.tenant?.name ?? t('absent'),
    },
  ]
  for (const column of columns)
    column.header = ({ column: tableColumn }) => (
      <DataTableColumnHeader column={tableColumn} title={column.meta?.label ?? ''} />
    )
  return columns
}
