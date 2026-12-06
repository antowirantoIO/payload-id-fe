'use client'

import type { RowSelectionState, SortingState } from '@tanstack/react-table'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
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
import { RecordPageHeader } from '@/components/shared/record-page-header'
import { SemanticStatus } from '@/components/shared/semantic-status'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Link, useRouter } from '@/i18n/navigation'
import { downloadFile } from '@/lib/download'
import { useChannelWorkspace } from '../hooks/use-channel-workspace'
import {
  type Channel,
  channelCategories,
  channelDirections,
  channelStatuses,
  emptyChannel,
  exportChannels,
  filterChannels,
} from '../lib/model'
import { buildChannelColumns } from './channel-columns'
import { ChannelFormDialog } from './channel-form-dialog'

export function ChannelsPage({ detailId }: { detailId?: string }) {
  const t = useTranslations('channels')
  const table = useTranslations('table')
  const local = useChannelWorkspace()
  const router = useRouter()
  const listHref = '/partners/channels'
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'current' | 'archived'>('current')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [editing, setEditing] = useState<Channel | 'new' | null>(null)
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [sorting, setSorting] = useState<SortingState>([{ id: 'updated_at', desc: true }])
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const [action, setAction] = useState<'archive' | 'restore' | Channel['status'] | null>(null)
  const [actionError, setActionError] = useState(false)
  const selected = local.rows.find((row) => row.id === detailId)
  const visible = useMemo(
    () =>
      applyTableFilter(
        filterChannels(local.rows, search, scope === 'archived').filter(
          (row) => Boolean(row.deleted_at) === (scope === 'archived'),
        ),
        filter,
      ),
    [local.rows, search, scope, filter],
  )
  const columns = useMemo(() => buildChannelColumns(t), [t])
  const actionLabel =
    action === 'archive'
      ? t('archive')
      : action === 'restore'
        ? t('restore')
        : action
          ? t(`statuses.${action}`)
          : ''
  function confirm() {
    if (!selected || !action || !local.can(action === 'archive' ? 'delete' : 'update')) return
    if (!local.act(selected.id, action)) {
      setActionError(true)
      return
    }
    setAction(null)
    setSelection({})
  }
  return (
    <div className={detailId ? 'space-y-6' : 'space-y-3'}>
      {detailId ? (
        <RecordPageHeader
          title={selected ? t('details') : local.ready ? table('recordUnavailable') : t('loading')}
          reference={selected?.code}
          list={t('title')}
          href={listHref}
          back={table('backToList')}
        />
      ) : (
        <WorkspaceListHeader
          title={t('title')}
          description={t('description')}
          extraActions={
            local.canViewMappings && (
              <Link
                className="text-sm font-medium text-primary hover:underline"
                href="/partners/channel-mappings"
              >
                {t('manageMappings')}
              </Link>
            )
          }
          exportCsv={{
            disabled: !visible.length,
            onClick: () => downloadFile(exportChannels(visible), 'channels.csv'),
          }}
          create={
            local.can('create')
              ? { label: t('add'), disabled: !local.ready, onClick: () => setEditing('new') }
              : undefined
          }
        />
      )}
      {local.notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(local.notice)}
        </p>
      )}
      {!detailId && (
        <TableWorkspace
          label={t('title')}
          columns={columns}
          data={visible}
          isLoading={!local.ready}
          getRowId={(row) => row.id}
          sorting={sorting}
          onSortingChange={setSorting}
          density={density}
          onDensityChange={setDensity}
          rowSelection={selection}
          onRowSelectionChange={setSelection}
          onRowClick={(row) => router.push(`${listHref}/${encodeURIComponent(row.original.id)}`)}
          emptyMessage={t('empty')}
          bulkActions={[
            {
              label: table('exportSelectedCsv'),
              icon: Download,
              onSelect: (ids) =>
                downloadFile(
                  exportChannels(visible.filter((row) => ids.includes(row.id))),
                  'channels.csv',
                ),
            },
          ]}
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
            searchLabel: t('search'),
            searchPlaceholder: t('searchPlaceholder'),
            scope: {
              value: scope,
              onChange: (value) => {
                setScope(value)
                setSelection({})
              },
            },
            fields: [
              { id: 'created_at', label: table('createdDate'), type: 'date', includeTime: true },
              {
                id: 'status',
                label: t('status'),
                type: 'enum',
                options: channelStatuses.map((value) => ({ value, label: t(`statuses.${value}`) })),
              },
              {
                id: 'category',
                label: t('category'),
                type: 'enum',
                options: channelCategories.map((value) => ({
                  value,
                  label: t(`categories.${value}`),
                })),
              },
              {
                id: 'direction',
                label: t('direction'),
                type: 'enum',
                options: channelDirections.map((value) => ({
                  value,
                  label: t(`directions.${value}`),
                })),
              },
            ],
            quickFields: ['status', 'category', 'direction'],
            sort:
              sorting.length === 1 && sorting[0].id === 'updated_at'
                ? sorting[0].desc
                  ? 'newest'
                  : 'oldest'
                : 'custom',
            onSort: (value) => setSorting([{ id: 'updated_at', desc: value !== 'oldest' }]),
            sortOptions: [
              { value: 'newest', label: t('newest') },
              { value: 'oldest', label: t('oldest') },
            ],
            onReset: () => {
              setScope('current')
              setSearch('')
              setFilter(EMPTY_FILTER)
              setSelection({})
              local.setNotice('')
            },
          }}
        />
      )}
      {selected && local.ready && (
        <RecordLayout
          summary={
            <RecordSummary title={table('recordSummary')}>
              <RecordSummaryHero
                label={t('name')}
                value={selected.name}
                status={
                  <SemanticStatus
                    label={selected.deleted_at ? t('archived') : t(`statuses.${selected.status}`)}
                    tone={
                      selected.deleted_at
                        ? 'neutral'
                        : selected.status === 'ACTIVE'
                          ? 'success'
                          : selected.status === 'MAINTENANCE'
                            ? 'warning'
                            : 'neutral'
                    }
                  />
                }
              />
              <RecordFields
                summary
                fields={[
                  [t('code'), selected.code],
                  [t('provider'), selected.provider_name ?? t('noProvider')],
                  [t('currency'), selected.currency],
                ]}
              />
              <div className="flex flex-wrap gap-2">
                {!selected.deleted_at && local.can('update') && (
                  <>
                    <Button variant="outline" onClick={() => setEditing(selected)}>
                      {t('edit')}
                    </Button>
                    {channelStatuses
                      .filter((status) => status !== selected.status)
                      .map((status) => (
                        <Button key={status} variant="outline" onClick={() => setAction(status)}>
                          {t(`statuses.${status}`)}
                        </Button>
                      ))}
                  </>
                )}
                {!selected.deleted_at && local.can('delete') && (
                  <Button variant="destructive" onClick={() => setAction('archive')}>
                    {t('archive')}
                  </Button>
                )}
                {selected.deleted_at && local.can('update') && (
                  <Button variant="outline" onClick={() => setAction('restore')}>
                    {t('restore')}
                  </Button>
                )}
              </div>
            </RecordSummary>
          }
        >
          <RecordCard
            title={t('details')}
            fields={[
              [t('code'), selected.code],
              [t('name'), selected.name],
              [t('category'), t(`categories.${selected.category}`)],
              [t('direction'), t(`directions.${selected.direction}`)],
            ]}
          />
          <RecordCard
            title={t('record')}
            fields={[
              [t('created'), selected.created_at],
              [t('updated'), selected.updated_at],
            ]}
          />
        </RecordLayout>
      )}
      {editing && (
        <ChannelFormDialog
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? emptyChannel() : editing}
          onClose={() => setEditing(null)}
          onSubmit={(draft) => {
            const result = local.save(draft, editing === 'new' ? undefined : editing.id)
            if (!result.id) return result.error ?? 'unavailable'
            if (editing === 'new') router.push(`${listHref}/${encodeURIComponent(result.id)}`)
            return null
          }}
        />
      )}
      {action && selected && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setAction(null)
              setActionError(false)
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('confirmAction', { action: actionLabel })}</DialogTitle>
              <DialogDescription>
                {action === 'archive'
                  ? t('deleteDescription')
                  : action === 'restore'
                    ? t('restoreDescription')
                    : t('statusDescription', { status: actionLabel })}
              </DialogDescription>
            </DialogHeader>
            <p className="font-mono text-sm">{selected.code}</p>
            {actionError && (
              <p role="alert" className="text-sm text-destructive">
                {t('unavailable')}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setAction(null)
                  setActionError(false)
                }}
              >
                {t('cancel')}
              </Button>
              <Button variant={action === 'archive' ? 'destructive' : 'default'} onClick={confirm}>
                {t('confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
