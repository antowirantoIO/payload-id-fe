'use client'

import type { SortingState, VisibilityState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { buttonVariants } from '@/components/ui/button'
import { Link, useRouter } from '@/i18n/navigation'
import { formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { entryTypes } from '../contracts'
import { groupJournals, journalHref, ledgerCsv, ledgerHref, searchLedger } from '../model'
import { ledgerColumns } from './ledger-columns'
import { LedgerEntryType, referenceTypeLabel } from './ledger-display'
import { useLedger } from './ledger-provider'

const sorts = {
  newest: [{ id: 'posted_at', desc: true }],
  oldest: [{ id: 'posted_at', desc: false }],
  highest: [{ id: 'debit', desc: true }],
} satisfies Record<string, SortingState>
const sortKeys = Object.keys(sorts) as (keyof typeof sorts)[]

export function LedgerPage({ initialSearch = '' }: { initialSearch?: string }) {
  const { entries, canWrite } = useLedger()
  const t = useTranslations('ledger')
  const locale = useLocale()
  const router = useRouter()
  const [search, setSearch] = useState(initialSearch)
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [sorting, setSorting] = useState<SortingState>(sorts.newest)
  const [visibility, setVisibility] = useState<VisibilityState>({
    tenant: false,
  })
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const [expanded, setExpanded] = useState(new Set<string>())
  const columns = useMemo(
    () =>
      ledgerColumns(t, locale, expanded, (id) =>
        setExpanded((current) => {
          const next = new Set(current)
          if (!next.delete(id)) next.add(id)
          return next
        }),
      ),
    [t, locale, expanded],
  )
  const rows = useMemo(
    () =>
      applyTableFilter(
        initialSearch && initialSearch === search
          ? entries.filter((entry) => entry.account_code === initialSearch)
          : searchLedger(entries, search),
        filter,
      ),
    [entries, search, filter, initialSearch],
  )
  const journals = useMemo(() => groupJournals(entries, rows), [entries, rows])
  const sort =
    sortKeys.find(
      (key) =>
        sorting.length === 1 &&
        sorting[0].id === sorts[key][0].id &&
        sorting[0].desc === sorts[key][0].desc,
    ) ?? 'custom'
  const accounts = new Map(entries.map((entry) => [entry.account_code, entry.account_name]))
  const references = [...new Set(entries.map((entry) => entry.reference_type))]

  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        extraActions={
          <>
            <Link
              href={`${ledgerHref}/accounts`}
              className={buttonVariants({ variant: 'outline', size: 'toolbar', shape: 'pill' })}
            >
              {t('coa')}
            </Link>
            {canWrite && (
              <Link
                href={`${ledgerHref}/post`}
                className={buttonVariants({ size: 'toolbar', shape: 'pill' })}
              >
                {t('postJournal')}
              </Link>
            )}
          </>
        }
        exportCsv={{
          disabled: !rows.length,
          onClick: () => downloadFile(ledgerCsv(rows), 'ledger-mock.csv'),
        }}
      />
      <TableWorkspace
        label={t('title')}
        columns={columns}
        data={journals}
        getRowId={(row) => row.id}
        onRowClick={({ original }) => router.push(journalHref(original.id))}
        renderRowDetails={({ original }) =>
          expanded.has(original.id) ? (
            <div
              className="sticky left-0 max-w-[calc(100vw-4rem)] p-3 sm:max-w-none sm:px-6"
              role="group"
              aria-label={t('journalEntries')}
            >
              <ul className="divide-y rounded-xl border bg-card px-3">
                {original.lines.map((line) => (
                  <li
                    key={line.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5 text-xs sm:grid-cols-[minmax(0,1fr)_7rem_10rem]"
                  >
                    <span className="min-w-0 wrap-anywhere">
                      <strong className="mr-2 font-mono">{line.account_code}</strong>
                      {line.account_name}
                    </span>
                    <LedgerEntryType type={line.entry_type} />
                    <span className="col-span-2 text-right font-medium wrap-anywhere tabular-nums sm:col-span-1">
                      {formatDecimalMoney(locale, line.currency, line.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null
        }
        sorting={sorting}
        onSortingChange={setSorting}
        columnVisibility={visibility}
        onColumnVisibilityChange={setVisibility}
        density={density}
        onDensityChange={setDensity}
        emptyMessage={t(entries.length ? 'noMatches' : 'empty')}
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
            { id: 'posted_at', label: t('postedAt'), type: 'date' },
            {
              id: 'entry_type',
              label: t('entryType'),
              type: 'enum',
              options: entryTypes.map((value) => ({ value, label: t(`entryTypes.${value}`) })),
            },
            {
              id: 'reference_type',
              label: t('referenceType'),
              type: 'enum',
              options: references.map((value) => ({ value, label: referenceTypeLabel(t, value) })),
            },
            {
              id: 'account_code',
              label: t('account'),
              type: 'enum',
              options: Array.from(accounts, ([value, name]) => ({
                value,
                label: `${value} · ${name}`,
              })).sort((a, b) => a.value.localeCompare(b.value)),
            },
          ],
          quickFields: ['posted_at', 'entry_type', 'reference_type'],
          sort,
          sortOptions: sortKeys.map((value) => ({ value, label: t(value) })),
          onSort: (value) => {
            if (Object.hasOwn(sorts, value)) setSorting(sorts[value as keyof typeof sorts])
          },
        }}
      />
    </div>
  )
}
