'use client'

import type { ColumnDef, SortingState } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { EMPTY_FILTER, type FilterGroup } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { RecordCard } from '@/components/shared/record-layout'
import { RecordDetailLink, RecordPageHeader } from '@/components/shared/record-page-header'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/i18n/navigation'
import { formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { csv } from './csv'
import { EditDialog, ImportDialog, Simulator } from './forms'
import {
  dayOf,
  defaultMerchant,
  type Fee,
  feeTypes,
  type Kind,
  kinds,
  paths,
  type Row,
  type Workspace,
} from './model'
import { usePricing } from './provider'

export { PricingProvider } from './provider'

const statuses = ['active', 'scheduled', 'expired', 'inactive'] as const
function status(row: Row): (typeof statuses)[number] {
  const day = dayOf(new Date().toISOString())
  return !row.is_active
    ? 'inactive'
    : row.effective_from > day
      ? 'scheduled'
      : row.effective_to && row.effective_to < day
        ? 'expired'
        : 'active'
}
function names(workspace: Workspace, row: Row, fallback: string) {
  return {
    merchant:
      row.merchant_id === defaultMerchant
        ? fallback
        : workspace.merchants.find((v) => v.id === row.merchant_id)?.name,
    provider: workspace.providers.find((v) => v.id === row.provider_id)?.name,
    channel: workspace.channels.find((v) => v.id === row.channel_id)?.name,
  }
}
const href = (row: Row) => `${paths[row.kind]}/${row.id}`
const formula = (v: Fee, locale: string) =>
  [
    v.fee_type !== 'PERCENTAGE' && v.flat_amount
      ? formatDecimalMoney(locale, 'IDR', v.flat_amount)
      : '',
    v.fee_type !== 'FLAT' && v.percentage_amount !== undefined
      ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 8 }).format(
          Number(v.percentage_amount),
        )
      : '',
  ]
    .filter(Boolean)
    .join(' + ')

export function PricingOverview() {
  const t = useTranslations('pricing')
  const { workspace, rows, ready } = usePricing()
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-4">
      <WorkspaceHeader
        title={t('title')}
        description={t('intro')}
        actions={
          workspace.permissions.rule.read && (
            <Button disabled={!ready} onClick={() => setOpen(true)}>
              {t('simulate')}
            </Button>
          )
        }
      />
      <div className="grid gap-3 md:grid-cols-3">
        {kinds
          .filter((kind) => workspace.permissions[kind].read)
          .map((kind) => (
            <RecordCard key={kind} title={t(kind)}>
              <p className="text-sm text-muted-foreground">{t(`${kind}Help`)}</p>
              <p className="text-2xl font-semibold">
                {
                  [...rows.values()].filter((row) => row.kind === kind && status(row) === 'active')
                    .length
                }
              </p>
            </RecordCard>
          ))}
      </div>
      {open && <Simulator onClose={() => setOpen(false)} />}
    </div>
  )
}

type ListRow = Row & ReturnType<typeof names> & { status: ReturnType<typeof status> }
export function PricingList({ kind }: { kind: Kind }) {
  const t = useTranslations('pricing')
  const locale = useLocale()
  const router = useRouter()
  const { rows, workspace, ready } = usePricing()
  const [dialog, setDialog] = useState<'create' | 'simulate' | 'import'>()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [sorting, setSorting] = useState<SortingState>([{ id: 'effective_from', desc: true }])
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const data = useMemo(() => {
    const query = search.trim().toLowerCase()
    return applyTableFilter(
      [...rows.values()]
        .filter((row) => row.kind === kind)
        .map((row) => ({
          ...row,
          ...names(workspace, row, t('defaultMerchant')),
          status: status(row),
        }))
        .filter(
          (row) =>
            !query ||
            [row.id, row.merchant, row.provider, row.channel, row.direction, row.fee_type].some(
              (v) => v?.toLowerCase().includes(query),
            ),
        ),
      filter,
    )
  }, [rows, workspace, t, kind, search, filter])
  const columns = useMemo<ColumnDef<ListRow>[]>(
    () => [
      {
        id: 'entry',
        header: t('details'),
        cell: ({ row: { original } }) => (
          <RecordDetailLink href={href(original)}>
            {[original.merchant, original.provider, original.channel].filter(Boolean).join(' · ')}
          </RecordDetailLink>
        ),
      },
      ...(kind !== 'provider' ? [{ accessorKey: 'direction', header: t('fields.direction') }] : []),
      { accessorKey: 'fee_type', header: t('fields.fee_type') },
      {
        id: 'formula',
        header: t('formula'),
        cell: ({ row }) => formula(row.original, locale),
      },
      { accessorKey: 'effective_from', header: t('fields.effective_from') },
      {
        accessorKey: 'effective_to',
        header: t('fields.effective_to'),
        cell: ({ row }) => row.original.effective_to ?? '—',
      },
      { accessorKey: 'status', header: t('status'), cell: ({ row }) => t(row.original.status) },
    ],
    [t, kind, locale],
  )
  const exportFields = [
    'id',
    'tenant_id',
    'merchant_id',
    'provider_id',
    'channel_id',
    'direction',
    'fee_type',
    'flat_amount',
    'percentage_amount',
    'min_fee',
    'max_fee',
    'currency',
    'effective_from',
    'effective_to',
    'status',
  ] as const
  const close = () => setDialog(undefined)
  return (
    <div className="space-y-3">
      <WorkspaceListHeader
        title={t(kind)}
        description={t(`${kind}Help`)}
        create={
          workspace.permissions[kind].create
            ? { label: t('create'), disabled: !ready, onClick: () => setDialog('create') }
            : undefined
        }
        extraActions={
          kind === 'rule' && (
            <>
              <Button
                variant="outline"
                size="toolbar"
                disabled={!ready}
                onClick={() => setDialog('simulate')}
              >
                {t('simulate')}
              </Button>
              {workspace.permissions.rule.create && (
                <Button
                  variant="outline"
                  size="toolbar"
                  disabled={!ready}
                  onClick={() => setDialog('import')}
                >
                  {t('import')}
                </Button>
              )}
            </>
          )
        }
        exportCsv={{
          disabled: !ready || !data.length,
          onClick: () =>
            downloadFile(
              csv([
                [...exportFields, 'data_source'],
                ...data.map((r) => [...exportFields.map((key) => r[key]), 'DEMO']),
              ]),
              `pricing-${kind}-demo.csv`,
            ),
        }}
      />
      <TableWorkspace<ListRow>
        label={t(kind)}
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        emptyMessage={t(ready ? 'empty' : 'loading')}
        sorting={sorting}
        onSortingChange={setSorting}
        density={density}
        onDensityChange={setDensity}
        onRowClick={({ original }) => router.push(href(original))}
        toolbar={{
          search,
          onSearch: setSearch,
          searchLabel: t('search'),
          searchPlaceholder: t('search'),
          filter,
          onFilter: setFilter,
          onReset: () => {
            setSearch('')
            setFilter(EMPTY_FILTER)
          },
          sort: sorting[0]?.id === 'effective_from' ? (sorting[0].desc ? 'new' : 'old') : 'custom',
          onSort: (value) => setSorting([{ id: 'effective_from', desc: value === 'new' }]),
          sortOptions: [
            { value: 'new', label: `↓ ${t('fields.effective_from')}` },
            { value: 'old', label: `↑ ${t('fields.effective_from')}` },
          ],
          quickFields: ['status', 'fee_type'],
          fields: [
            {
              id: 'fee_type',
              type: 'enum',
              label: t('fields.fee_type'),
              options: feeTypes.map((value) => ({ value, label: value })),
            },
            {
              id: 'status',
              type: 'enum',
              label: t('status'),
              options: statuses.map((value) => ({ value, label: t(value) })),
            },
          ],
        }}
      />
      {dialog === 'create' && (
        <EditDialog
          kind={kind}
          action="create"
          onClose={close}
          onSaved={(id) => router.push(`${paths[kind]}/${id}`)}
        />
      )}
      {dialog === 'simulate' && <Simulator onClose={close} />}
      {dialog === 'import' && <ImportDialog onClose={close} />}
    </div>
  )
}

export function PricingDetail({ kind, id }: { kind: Kind; id: string }) {
  const t = useTranslations('pricing')
  const table = useTranslations('table')
  const locale = useLocale()
  const router = useRouter()
  const { rows, workspace, ready, history } = usePricing()
  const [action, setAction] = useState<'update' | 'remove' | 'clone' | 'tier'>()
  const entry = rows.get(id)
  const row = entry?.kind === kind ? entry : undefined
  const p = workspace.permissions[kind]
  const party = row ? names(workspace, row, t('defaultMerchant')) : undefined
  const money = (v?: string) => (v === undefined ? '—' : formatDecimalMoney(locale, 'IDR', v))
  const entries = history.get(id) ?? []
  return (
    <div className="space-y-4">
      <RecordPageHeader
        title={t('details')}
        reference={row?.id}
        list={t(kind)}
        href={paths[kind]}
        back={table('backToList')}
        actions={
          ready &&
          row?.is_active && (
            <>
              {p.update && (
                <Button variant="outline" size="sm" onClick={() => setAction('update')}>
                  {t('update')}
                </Button>
              )}
              {kind === 'rule' && p.create && (
                <Button variant="outline" size="sm" onClick={() => setAction('clone')}>
                  {t('clone')}
                </Button>
              )}
              {kind === 'rule' && p.update && (
                <Button variant="outline" size="sm" onClick={() => setAction('tier')}>
                  {t('tier')}
                </Button>
              )}
              {p.remove && (
                <Button variant="destructive" size="sm" onClick={() => setAction('remove')}>
                  {t(kind === 'rule' ? 'deactivate' : 'remove')}
                </Button>
              )}
            </>
          )
        }
      />
      {!row ? (
        <p role="status">{t(ready ? 'missing' : 'loading')}</p>
      ) : (
        <>
          <RecordCard
            title={t(kind)}
            fields={[
              [t('status'), t(status(row))],
              [
                t('fields.tenant_id'),
                row.tenant_id ? `${workspace.tenant.name} · ${workspace.tenant.id}` : '—',
              ],
              [t('fields.merchant_id'), party?.merchant ?? '—'],
              [t('fields.provider_id'), party?.provider ?? '—'],
              [t('fields.channel_id'), party?.channel ?? '—'],
              [t('fields.direction'), row.direction ?? '—'],
              [t('fields.fee_type'), `${row.fee_type} · ${formula(row, locale)}`],
              [t('fields.min_fee'), money(row.min_fee)],
              [t('fields.max_fee'), money(row.max_fee)],
              [t('fields.effective_from'), row.effective_from],
              [t('fields.effective_to'), row.effective_to ?? '—'],
              [t('fields.created_at'), row.created_at],
              [t('fields.updated_at'), row.updated_at],
            ]}
          />
          {kind === 'rule' && (
            <RecordCard title={t('tiers')}>
              {row.tiers.length ? (
                <ul className="divide-y">
                  {row.tiers.map((tier) => (
                    <li className="py-2 text-sm" key={tier.min_volume}>
                      <strong>{tier.tier_name}</strong> · {tier.min_volume}–{tier.max_volume ?? '∞'}{' '}
                      · {formula(tier, locale)} · {t('fields.min_fee')}: {money(tier.min_fee)} ·{' '}
                      {t('fields.max_fee')}: {money(tier.max_fee)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t('noTiers')}</p>
              )}
            </RecordCard>
          )}
        </>
      )}
      {((kind === 'rule' && row) ||
        (entries.length > 0 && !row && entries.at(-1)?.before?.kind === kind)) && (
        <RecordCard title={t('history')}>
          {entries.length ? (
            <ol className="divide-y">
              {entries.toReversed().map(({ event, before, after }) => (
                <li className="py-2 text-sm wrap-anywhere" key={event.id}>
                  <strong>
                    {t(event.action === 'remove' && kind === 'rule' ? 'deactivate' : event.action)}
                  </strong>{' '}
                  · <time dateTime={event.at}>{event.at}</time>
                  {event.reason && <p>{event.reason}</p>}
                  <p>
                    {[before && formula(before, locale), after && formula(after, locale)]
                      .filter(Boolean)
                      .join(' → ')}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p>{t('noHistory')}</p>
          )}
        </RecordCard>
      )}
      {action && row && (
        <EditDialog
          kind={kind}
          action={action}
          row={row}
          onClose={() => setAction(undefined)}
          onSaved={(newId) => router.push(`${paths[kind]}/${newId}`)}
        />
      )}
    </div>
  )
}
