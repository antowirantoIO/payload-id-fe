'use client'

import type { ColumnDef, SortingState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
  RecordSummaryHero,
} from '@/components/shared/record-layout'
import { RecordDetailLink, RecordPageHeader } from '@/components/shared/record-page-header'
import { Button, buttonVariants } from '@/components/ui/button'
import { Link, useRouter } from '@/i18n/navigation'
import { compareDecimals, formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { reconDateFormat } from './display'
import { DisputeDialog } from './dispute-dialog'
import {
  availableActions,
  type Command,
  type Dispute,
  disputeHref,
  disputeStatuses,
  disputesHref,
  operators,
  priorities,
} from './dispute-model'
import { batchHref, csv } from './model'
import { useBatches } from './provider'

type QueueRow = Dispute & { provider: string; assignee: string }
const sorts = {
  newest: [{ id: 'updated_at', desc: true }],
  oldest: [{ id: 'updated_at', desc: false }],
} satisfies Record<string, SortingState>

export function DisputesPage({ batchFilter }: { batchFilter?: string }) {
  const t = useTranslations('reconDisputes')
  const b = useTranslations('reconBatches')
  const locale = useLocale()
  const router = useRouter()
  const { disputes, ready } = useBatches()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [sorting, setSorting] = useState<SortingState>(sorts.newest)
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return applyTableFilter(
      Array.from(disputes.values(), ({ dispute, batch }) => ({
        ...dispute,
        provider: batch.provider?.name ?? '—',
        assignee: dispute.assigned_to?.name ?? '',
      })).filter(
        (row) =>
          (!batchFilter || row.recon_batch_id === batchFilter) &&
          (!needle ||
            [row.id, row.recon_batch_id, row.provider, row.assignee].some((value) =>
              value.toLowerCase().includes(needle),
            )),
      ),
      filter,
    )
  }, [disputes, filter, search, batchFilter])
  const columns = useMemo<ColumnDef<QueueRow>[]>(() => {
    const date = reconDateFormat(locale, true)
    return [
      {
        accessorKey: 'id',
        header: t('id'),
        cell: ({ row }) => (
          <RecordDetailLink href={disputeHref(row.original.id)}>{row.original.id}</RecordDetailLink>
        ),
      },
      { accessorKey: 'provider', header: b('provider') },
      {
        accessorKey: 'dispute_type',
        header: t('type'),
        cell: ({ row }) => t(`types.${row.original.dispute_type}`),
      },
      {
        accessorKey: 'status',
        header: t('status'),
        cell: ({ row }) => t(`statuses.${row.original.status}`),
      },
      {
        accessorKey: 'priority',
        header: t('priority'),
        sortingFn: (a, b) =>
          priorities.indexOf(a.original.priority) - priorities.indexOf(b.original.priority),
        cell: ({ row }) => t(`priorities.${row.original.priority}`),
      },
      {
        accessorKey: 'assignee',
        header: t('owner'),
        cell: ({ row }) => row.original.assignee || t('unassigned'),
      },
      {
        accessorKey: 'amount_at_stake',
        header: t('stake'),
        sortingFn: (a, b) =>
          compareDecimals(a.original.amount_at_stake, b.original.amount_at_stake),
        cell: ({ row }) => formatDecimalMoney(locale, 'IDR', row.original.amount_at_stake),
      },
      {
        accessorKey: 'updated_at',
        header: b('updated'),
        cell: ({ row }) => date.format(new Date(row.original.updated_at)),
      },
    ]
  }, [t, b, locale])
  const sort =
    sorting.length === 1 && sorting[0].id === 'updated_at'
      ? sorting[0].desc
        ? 'newest'
        : 'oldest'
      : 'custom'
  const fields = [
    'id',
    'recon_batch_id',
    'provider',
    'dispute_type',
    'status',
    'priority',
    'assignee',
    'amount_at_stake',
    'updated_at',
  ] as const
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        exportCsv={{
          disabled: !ready || !rows.length,
          onClick: () =>
            downloadFile(
              csv(
                fields,
                rows.map((row) => fields.map((key) => row[key])),
              ),
              'recon-disputes-demo.csv',
            ),
        }}
      />
      {batchFilter && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            {b('id')}: <span className="wrap-anywhere">{batchFilter}</span>
          </span>
          <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} href={disputesHref}>
            {t('all')}
          </Link>
        </div>
      )}
      <TableWorkspace<QueueRow>
        label={t('title')}
        notice={b('demo')}
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        emptyMessage={t('empty')}
        sorting={sorting}
        onSortingChange={setSorting}
        density={density}
        onDensityChange={setDensity}
        onRowClick={({ original }) => router.push(disputeHref(original.id))}
        toolbar={{
          search,
          onSearch: setSearch,
          searchLabel: t('search'),
          searchPlaceholder: t('placeholder'),
          filter,
          onFilter: setFilter,
          onReset: () => {
            setSearch('')
            setFilter(EMPTY_FILTER)
          },
          sort,
          onSort: (value) => {
            if (value === 'newest' || value === 'oldest') setSorting(sorts[value])
          },
          sortOptions: [
            { value: 'newest', label: t('newest') },
            { value: 'oldest', label: t('oldest') },
          ],
          quickFields: ['status', 'priority'],
          fields: [
            {
              id: 'status',
              type: 'enum',
              label: t('status'),
              options: disputeStatuses.map((value) => ({ value, label: t(`statuses.${value}`) })),
            },
            {
              id: 'priority',
              type: 'enum',
              label: t('priority'),
              options: priorities.map((value) => ({ value, label: t(`priorities.${value}`) })),
            },
          ],
        }}
      />
    </div>
  )
}

export function DisputeDetailPage({ id }: { id: string }) {
  const t = useTranslations('reconDisputes')
  const b = useTranslations('reconBatches')
  const table = useTranslations('table')
  const locale = useLocale()
  const { disputes, canResolve, ready } = useBatches()
  const [action, setAction] = useState<Command['action'] | null>(null)
  const record = disputes.get(id)
  const dispute = record?.dispute
  const options = dispute ? availableActions(dispute.status) : []
  const time = reconDateFormat(locale, true)
  const fmt = (at?: string) => (at ? time.format(new Date(at)) : '—')
  const money = (amount?: string) =>
    amount === undefined ? '—' : formatDecimalMoney(locale, 'IDR', amount)
  const operatorName = (id: string) => operators.find((op) => op.id === id)?.name

  return (
    <div className="min-w-0 space-y-5">
      <RecordPageHeader
        title={t('detail')}
        reference={dispute?.id}
        list={t('title')}
        href={disputesHref}
        back={table('backToList')}
        actions={
          record && (
            <Link
              href={batchHref(record.batch.id)}
              className={buttonVariants({ variant: 'outline', size: 'toolbar' })}
            >
              {t('batch')}
            </Link>
          )
        }
      />
      <p className="text-sm text-muted-foreground">{b('demo')}</p>
      {record && dispute ? (
        <RecordLayout
          summary={
            <RecordSummary title={table('recordSummary')}>
              <RecordSummaryHero
                label={t('stake')}
                value={money(dispute.amount_at_stake)}
                status={
                  <span role="status" aria-label={t('status')}>
                    {t(`statuses.${dispute.status}`)}
                  </span>
                }
              />
              <RecordFields
                summary
                fields={[
                  [t('priority'), t(`priorities.${dispute.priority}`)],
                  [t('owner'), dispute.assigned_to?.name ?? t('unassigned')],
                  [t('escalatedTo'), dispute.escalated_to?.name ?? '—'],
                ]}
              />
            </RecordSummary>
          }
        >
          <RecordCard
            title={t('detail')}
            fields={[
              [t('type'), t(`types.${dispute.dispute_type}`)],
              [b('provider'), record.batch.provider?.name ?? '—'],
              [b('tenant'), record.batch.tenant?.name ?? '—'],
              [b('created'), fmt(dispute.created_at)],
              [b('updated'), fmt(dispute.updated_at)],
              [
                t('resolution'),
                dispute.resolution_type ? t(`resolutions.${dispute.resolution_type}`) : '—',
              ],
              [t('resolutionNotes'), dispute.resolution_notes ?? '—'],
              [
                t('resolvedBy'),
                dispute.resolved_by
                  ? `${dispute.resolved_by.name} · ${fmt(dispute.resolved_at)}`
                  : '—',
              ],
            ]}
          >
            {!options.length ? (
              <p className="text-sm text-muted-foreground">{t('final')}</p>
            ) : !canResolve ? (
              <p className="text-sm text-muted-foreground">{t('readOnly')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {options.map((option, index) => (
                  <Button
                    key={option}
                    disabled={!ready}
                    variant={index === 0 ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setAction(option)}
                  >
                    {t(`actions.${option}`)}
                  </Button>
                ))}
              </div>
            )}
          </RecordCard>
          <RecordCard
            title={t('evidence')}
            fields={[
              [b('match'), b(`matches.${record.item.match_status}`)],
              [b('transaction'), record.item.transaction_id ?? '—'],
              [b('providerRecord'), record.item.recon_provider_data_id ?? '—'],
              [b('amount_internal'), money(record.item.internal_amount)],
              [b('amount_provider'), money(record.item.provider_amount)],
              [b('amount_difference'), money(record.item.amount_difference)],
              [b('internalStatus'), record.item.internal_status ?? '—'],
              [b('providerStatus'), record.item.provider_status ?? '—'],
            ]}
          />
          <RecordCard title={t('history')}>
            {dispute.history.length ? (
              <ol className="divide-y">
                {dispute.history.toReversed().map(({ id, at, command }) => (
                  <li key={id} className="space-y-1 py-2 text-sm wrap-anywhere">
                    <p>
                      <strong>{t(`actions.${command.action}`)}</strong> ·{' '}
                      <time dateTime={at}>{fmt(at)}</time>
                    </p>
                    {command.action === 'assign' && <p>{operatorName(command.assigned_to)}</p>}
                    {command.action === 'escalate' && (
                      <p>
                        {operatorName(command.escalated_to)} · {command.reason}
                      </p>
                    )}
                    {command.action === 'notes' && <p>{command.notes}</p>}
                    {command.action === 'resolve' && (
                      <p>
                        {t(`resolutions.${command.resolution_type}`)} · {command.resolution_notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noHistory')}</p>
            )}
          </RecordCard>
        </RecordLayout>
      ) : (
        <p role="status">{t(ready ? 'missing' : 'loading')}</p>
      )}
      {action && record && (
        <DisputeDialog
          dispute={record.dispute}
          item={record.item}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  )
}
