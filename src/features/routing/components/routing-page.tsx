'use client'

import type { RowSelectionState, SortingState } from '@tanstack/react-table'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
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
import { useRouter } from '@/i18n/navigation'
import { downloadFile } from '@/lib/download'
import { useRoutingDemo } from '../hooks/use-routing-demo'
import { filterRouting } from '../lib/model'
import type { RoutingRecord } from '../schemas/contracts'
import { buildRoutingColumns } from './routing-columns'
import { RoutingEditorDialog } from './routing-editor-dialog'

export function RoutingPage({
  permissions,
  detailId,
}: {
  permissions: string[]
  detailId?: string
}) {
  const t = useTranslations('routing')
  const table = useTranslations('table')
  const local = useRoutingDemo()
  const router = useRouter()
  const listHref = '/partners/routing'
  const canCreate = permissions.includes('merchant_provider_channel.create')
  const canUpdate = permissions.includes('merchant_provider_channel.update')
  const canDelete = permissions.includes('merchant_provider_channel.delete')
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'current' | 'archived'>('current')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [sorting, setSorting] = useState<SortingState>([{ id: 'updated', desc: true }])
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const [editing, setEditing] = useState<RoutingRecord | 'new' | null>(null)
  const [action, setAction] = useState<'enable' | 'disable' | 'archive' | 'restore' | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const source = scope === 'archived' ? local.deleted : local.rows
  const visible = useMemo(
    () =>
      applyTableFilter(filterRouting(source, search, ''), filter, (row, field) =>
        field === 'created_at' ? row.created : row[field as keyof RoutingRecord],
      ),
    [source, search, filter],
  )
  const archived = local.deleted.find((row) => row.id === detailId)
  const selected = archived ?? local.rows.find((row) => row.id === detailId)
  const columns = useMemo(() => buildRoutingColumns(t), [t])
  function reset() {
    setScope('current')
    setSearch('')
    setFilter(EMPTY_FILTER)
    setSelection({})
  }
  function csv(rows: RoutingRecord[]) {
    const fields = [
      'id',
      'provider_code',
      'provider_name',
      'channel_code',
      'channel_name',
      'merchant_scope',
      'provider_channel_code',
      'status',
      'min_amount',
      'max_amount',
      'default_expiry_minutes',
    ] as const
    const quote = (value: unknown) => {
      const text = String(value ?? '')
      return `"${(/^[=+\-@\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""')}"`
    }
    downloadFile(
      '﻿' +
        [
          fields.join(','),
          ...rows.map((row) => fields.map((key) => quote(row[key])).join(',')),
        ].join('\r\n'),
      'routing-rules.csv',
    )
  }
  function confirm() {
    if (!selected || !action) return
    const current = (action === 'restore' ? local.deleted : local.rows).find(
      (row) => row.id === selected.id,
    )
    if (!current) {
      setAction(null)
      return
    }
    try {
      if (action === 'archive' && canDelete) {
        if (!local.remove(current.id)) return setError('actionUnavailable')
        setNotice('removed')
      } else if (action === 'restore' && canUpdate) {
        if (!local.restore(current.id)) return setError('actionUnavailable')
        setNotice('restored')
      } else if ((action === 'enable' || action === 'disable') && canUpdate) {
        if (!local.changeStatus(current.id, action === 'enable' ? 'ACTIVE' : 'INACTIVE'))
          return setError('actionUnavailable')
        setNotice('changed')
      } else return
      setAction(null)
      setSelection({})
    } catch {
      setError('duplicate')
    }
  }
  return (
    <div className={detailId ? 'space-y-6' : 'space-y-3'}>
      {detailId ? (
        <RecordPageHeader
          title={selected ? t('details') : local.ready ? table('recordUnavailable') : t('loading')}
          reference={selected?.provider_channel_code}
          list={t('title')}
          href={listHref}
          back={table('backToList')}
        />
      ) : (
        <WorkspaceListHeader
          title={t('title')}
          description={t('description')}
          exportCsv={{ disabled: !visible.length, onClick: () => csv(visible) }}
          create={
            canCreate
              ? { label: t('add'), disabled: !local.ready, onClick: () => setEditing('new') }
              : undefined
          }
        />
      )}
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(notice)}
        </p>
      )}
      {!detailId && (
        <TableWorkspace
          label={t('title')}
          columns={columns}
          data={visible}
          isLoading={!local.ready}
          getRowId={(row) => row.id}
          density={density}
          onDensityChange={setDensity}
          sorting={sorting}
          onSortingChange={setSorting}
          rowSelection={selection}
          onRowSelectionChange={setSelection}
          onRowClick={(row) => router.push(`${listHref}/${encodeURIComponent(row.original.id)}`)}
          emptyMessage={t('empty')}
          bulkActions={[
            {
              label: table('exportSelectedCsv'),
              icon: Download,
              onSelect: (ids) => csv(visible.filter((row) => ids.includes(row.id))),
            },
          ]}
          footerSummary={(table) => {
            const { pageIndex, pageSize } = table.getState().pagination
            return t('resultRange', {
              start: visible.length ? pageIndex * pageSize + 1 : 0,
              end: Math.min((pageIndex + 1) * pageSize, visible.length),
              total: visible.length,
            })
          }}
          toolbar={{
            search,
            onSearch: (value) => {
              setSearch(value)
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
            filter,
            onFilter: (value) => {
              setFilter(value)
              setSelection({})
            },
            fields: [
              { id: 'created_at', label: table('createdDate'), type: 'date', includeTime: true },
              {
                id: 'status',
                label: t('status'),
                type: 'enum',
                options: ['ACTIVE', 'INACTIVE'].map((value) => ({
                  value,
                  label: t(value === 'ACTIVE' ? 'active' : 'inactive'),
                })),
              },
              {
                id: 'provider_code',
                label: t('provider'),
                type: 'enum',
                options: [...new Set(source.map((row) => row.provider_code))].map((value) => ({
                  value,
                  label: value,
                })),
              },
              {
                id: 'channel_code',
                label: t('channel'),
                type: 'enum',
                options: [...new Set(source.map((row) => row.channel_code))].map((value) => ({
                  value,
                  label: value,
                })),
              },
            ],
            quickFields: ['status', 'provider_code', 'channel_code'],
            sort:
              sorting.length === 1 && sorting[0].id === 'updated'
                ? sorting[0].desc
                  ? 'newest'
                  : 'oldest'
                : 'custom',
            onSort: (value) => setSorting([{ id: 'updated', desc: value !== 'oldest' }]),
            sortOptions: [
              { value: 'newest', label: t('newest') },
              { value: 'oldest', label: t('oldest') },
            ],
            onReset: reset,
          }}
        />
      )}
      {selected && local.ready && (
        <RecordLayout
          summary={
            <RecordSummary title={table('recordSummary')}>
              <RecordSummaryHero
                label={t('provider_channel_code')}
                value={selected.provider_channel_code}
                status={
                  <SemanticStatus
                    label={t(
                      archived ? 'archived' : selected.status === 'ACTIVE' ? 'active' : 'inactive',
                    )}
                    tone={!archived && selected.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                }
              />
              <RecordFields
                summary
                fields={[
                  [t('provider'), selected.provider_name],
                  [t('channel'), selected.channel_name],
                ]}
              />
              <div className="flex flex-wrap gap-2">
                {!archived && canUpdate && (
                  <>
                    <Button variant="outline" onClick={() => setEditing(selected)}>
                      {t('edit')}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setError('')
                        setAction(selected.status === 'ACTIVE' ? 'disable' : 'enable')
                      }}
                    >
                      {t(selected.status === 'ACTIVE' ? 'disable' : 'enable')}
                    </Button>
                  </>
                )}
                {!archived && canDelete && (
                  <Button
                    variant="destructive"
                    onClick={() => {
                      setError('')
                      setAction('archive')
                    }}
                  >
                    {t('archive')}
                  </Button>
                )}
                {archived && canUpdate && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setError('')
                      setAction('restore')
                    }}
                  >
                    {t('restore')}
                  </Button>
                )}
              </div>
            </RecordSummary>
          }
        >
          <RecordCard
            title={t('identity')}
            fields={(
              [
                'provider_name',
                'provider_code',
                'channel_name',
                'channel_code',
                'provider_channel_code',
              ] as const
            ).map((key) => [t(key), selected[key]])}
          />
          <RecordCard
            title={t('limits')}
            fields={(
              ['merchant_scope', 'min_amount', 'max_amount', 'default_expiry_minutes'] as const
            ).map((key) => [t(key), selected[key] ?? t('notProvided')])}
          />
          <RecordCard
            title={t('record')}
            fields={(['id', 'created', 'updated'] as const).map((key) => [t(key), selected[key]])}
          />
        </RecordLayout>
      )}
      {editing && (
        <RoutingEditorDialog
          key={editing === 'new' ? 'new' : editing.id}
          row={editing === 'new' ? undefined : editing}
          canSave={editing === 'new' ? canCreate : canUpdate}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            if (editing === 'new') {
              toast.success(t('saved'))
              router.push(`${listHref}/${encodeURIComponent(id)}`)
            } else setNotice('saved')
          }}
        />
      )}
      {action && selected && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setAction(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('confirmTitle', { action: t(action) })}</DialogTitle>
              <DialogDescription>{t(`actionDescriptions.${action}`)}</DialogDescription>
            </DialogHeader>
            <p className="font-mono text-sm">{selected.provider_channel_code}</p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setAction(null)}>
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
