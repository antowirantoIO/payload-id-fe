'use client'

import type { RowSelectionState, SortingState } from '@tanstack/react-table'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { FilterGroup } from '@/components/shared/data-table/filters'
import { EMPTY_FILTER } from '@/components/shared/data-table/filters'
import { applyTableFilter } from '@/components/shared/data-table/lib/apply-filter'
import { TableWorkspace } from '@/components/shared/data-table/table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import {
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
import { useProviderLocal } from '../hooks/use-provider-local'

import { exportProviders } from '../lib/export'
import { filterProviders, type Provider, statusTone } from '../lib/model'
import { buildProviderColumns } from './provider-columns'
import { ProviderCredentials } from './provider-credentials'
import { ProviderDetail } from './provider-detail'
import { ProviderForm } from './provider-form'

type Action = 'delete' | 'restore' | 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE' | 'test'
export function ProvidersPage({
  permissions,
  detailId,
}: {
  permissions: string[]
  detailId?: string
}) {
  const t = useTranslations('providers')
  const table = useTranslations('table')
  const local = useProviderLocal()
  const router = useRouter()
  const listHref = '/partners/providers'
  const canCreate = permissions.includes('provider.create')
  const canUpdate = permissions.includes('provider.update')
  const canDelete = permissions.includes('provider.delete')
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'current' | 'archived'>('current')
  const [filter, setFilter] = useState<FilterGroup>(EMPTY_FILTER)
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [sorting, setSorting] = useState<SortingState>([{ id: 'updated_at', desc: true }])
  const [density, setDensity] = useState<'normal' | 'compact' | 'comfortable'>('normal')
  const [editor, setEditor] = useState<Provider | 'new' | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const selected = local.rows.find((row) => row.id === detailId)
  const visible = useMemo(
    () =>
      applyTableFilter(
        filterProviders(
          local.rows.filter((row) => Boolean(row.deleted_at) === (scope === 'archived')),
          search,
        ),
        filter,
      ),
    [local.rows, scope, search, filter],
  )
  const columns = useMemo(() => buildProviderColumns(t), [t])
  function requestAction(value: Action) {
    setAction(value)
    setError('')
  }
  function reset() {
    setScope('current')
    setSearch('')
    setFilter(EMPTY_FILTER)
    setSelection({})
  }
  function confirm() {
    if (!selected || !action) return
    const current = local.rows.find((row) => row.id === selected.id)
    if (!current) return
    if (action === 'delete' && canDelete) {
      if (!local.remove(current.id)) return setError('actionUnavailable')
      setNotice('archivedNotice')
    } else if (action === 'restore' && canUpdate) {
      if (!local.restore(current.id)) return setError('actionUnavailable')
      setNotice('restoredNotice')
    } else if (action === 'test' && canUpdate && !current.deleted_at) {
      if (!local.test(current.id)) return setError('actionUnavailable')
      setNotice('localChecked')
    } else if (
      ['ACTIVE', 'INACTIVE', 'MAINTENANCE'].includes(action) &&
      canUpdate &&
      !current.deleted_at
    ) {
      if (!local.changeStatus(current.id, action as 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE'))
        return setError('actionUnavailable')
      setNotice('statusUpdated')
    } else return
    setAction(null)
    setSelection({})
  }
  const actionLabel =
    action === 'delete'
      ? t('archive')
      : action === 'restore'
        ? t('restore')
        : action === 'test'
          ? t('testConnection')
          : action === 'ACTIVE'
            ? t('active')
            : action === 'MAINTENANCE'
              ? t('maintenance')
              : t('inactive')
  return (
    <div className={detailId ? 'space-y-6' : 'space-y-3'}>
      {detailId ? (
        <RecordPageHeader
          title={local.ready ? (selected?.name ?? table('recordUnavailable')) : t('loading')}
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
            <>
              {permissions.includes('provider_channel.view') && (
                <Link
                  className="text-sm font-medium text-primary hover:underline"
                  href="/partners/channel-mappings"
                >
                  {t('manageMappings')}
                </Link>
              )}
              {permissions.includes('provider_credential.view') && (
                <Link
                  className="text-sm font-medium text-primary hover:underline"
                  href="/partners/credentials"
                >
                  {t('credentialMetadata')}
                </Link>
              )}
            </>
          }
          exportCsv={{
            disabled: !visible.length,
            onClick: () => downloadFile(exportProviders(visible), 'providers.csv'),
          }}
          create={
            canCreate
              ? {
                  label: t('add'),
                  disabled: !local.ready,
                  onClick: () => {
                    setError('')
                    setEditor('new')
                  },
                }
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
          sorting={sorting}
          onSortingChange={setSorting}
          density={density}
          onDensityChange={setDensity}
          rowSelection={selection}
          onRowSelectionChange={setSelection}
          onRowClick={(row) => router.push(`${listHref}/${encodeURIComponent(row.original.id)}`)}
          emptyMessage={t('noProviders')}
          bulkActions={[
            {
              label: table('exportSelectedCsv'),
              icon: Download,
              onSelect: (ids) =>
                downloadFile(
                  exportProviders(visible.filter((row) => ids.includes(row.id))),
                  'providers.csv',
                ),
            },
          ]}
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
                options: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'].map((value) => ({
                  value,
                  label: t(
                    value === 'ACTIVE'
                      ? 'active'
                      : value === 'INACTIVE'
                        ? 'inactive'
                        : 'maintenance',
                  ),
                })),
              },
              {
                id: 'health_status',
                label: t('health'),
                type: 'enum',
                options: ['HEALTHY', 'DEGRADED', 'DOWN', 'UNTESTED'].map((value) => ({
                  value,
                  label: value,
                })),
              },
            ],
            quickFields: ['status', 'health_status'],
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
            onReset: reset,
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
                    label={t(
                      selected.deleted_at
                        ? 'archived'
                        : selected.status === 'ACTIVE'
                          ? 'active'
                          : selected.status === 'INACTIVE'
                            ? 'inactive'
                            : 'maintenance',
                    )}
                    tone={selected.deleted_at ? 'neutral' : statusTone(selected.status)}
                  />
                }
              />
              <RecordFields
                summary
                fields={[
                  [t('code'), selected.code],
                  [t('currencies'), selected.supported_currencies.join(', ')],
                ]}
              />
              <div className="flex flex-wrap gap-2">
                {!selected.deleted_at && canUpdate && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setError('')
                        setEditor(selected)
                      }}
                    >
                      {t('edit')}
                    </Button>
                    <Button variant="outline" onClick={() => requestAction('test')}>
                      {t('testConnection')}
                    </Button>
                    {(['ACTIVE', 'INACTIVE', 'MAINTENANCE'] as const)
                      .filter((status) => status !== selected.status)
                      .map((status) => (
                        <Button
                          key={status}
                          variant="outline"
                          onClick={() => requestAction(status)}
                        >
                          {t(
                            status === 'ACTIVE'
                              ? 'active'
                              : status === 'INACTIVE'
                                ? 'inactive'
                                : 'maintenance',
                          )}
                        </Button>
                      ))}
                  </>
                )}
                {!selected.deleted_at && canDelete && (
                  <Button variant="destructive" onClick={() => requestAction('delete')}>
                    {t('archive')}
                  </Button>
                )}
                {selected.deleted_at && canUpdate && (
                  <Button variant="outline" onClick={() => requestAction('restore')}>
                    {t('restore')}
                  </Button>
                )}
              </div>
            </RecordSummary>
          }
        >
          <ProviderDetail provider={selected} />
          <ProviderCredentials key={selected.id} provider={selected} permissions={permissions} />
        </RecordLayout>
      )}
      {editor && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setEditor(null)
          }}
        >
          <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{t(editor === 'new' ? 'add' : 'edit')}</DialogTitle>
              <DialogDescription>{t('safeEdit')}</DialogDescription>
            </DialogHeader>
            <ProviderForm
              key={editor === 'new' ? 'new' : editor.id}
              initial={editor === 'new' ? undefined : editor}
              errorText={error ? t(error) : undefined}
              onClose={() => setEditor(null)}
              onSave={(value) => {
                if (!(editor === 'new' ? canCreate : canUpdate)) return
                const result = local.save(value, editor === 'new' ? undefined : editor.id)
                const message = Object.values(result.errors)[0]
                if (!result.id) {
                  setError(message ?? 'actionUnavailable')
                  return
                }
                setEditor(null)
                if (editor === 'new') {
                  toast.success(t('created'))
                  router.push(`${listHref}/${encodeURIComponent(result.id)}`)
                } else setNotice('updated')
              }}
            />
          </DialogContent>
        </Dialog>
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
              <DialogTitle>{t('confirmAction', { action: actionLabel })}</DialogTitle>
              <DialogDescription>
                {action === 'test'
                  ? t('localCheckDescription')
                  : action === 'delete'
                    ? t('archiveDescription')
                    : action === 'restore'
                      ? t('restoreDescription')
                      : t('statusDescription', { status: actionLabel })}
              </DialogDescription>
            </DialogHeader>
            <p className="font-mono text-sm">{selected.code}</p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setAction(null)}>
                {t('cancel')}
              </Button>
              <Button variant={action === 'delete' ? 'destructive' : 'default'} onClick={confirm}>
                {t('confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
