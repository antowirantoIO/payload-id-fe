'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { ClientTableWorkspace } from '@/components/shared/data-table/client-table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import { InputField, SelectField } from '@/components/shared/form/fields'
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
import { useChannelWorkspace } from '@/features/channels/client'
import { useProviderLocal } from '@/features/providers/client'
import { Link } from '@/i18n/navigation'
import { usePartnerDemoState } from '@/lib/workspace/use-partner-demo-state'
import { conflicts, exceedsMaximum, type Mapping, mappingSchema, parseMappings } from './model'

const seed = (): Mapping[] => []
type Option = { value: string; label: string }

export function ChannelMappingsPage({
  scope,
  permissions,
}: {
  scope: string
  permissions: string[]
}) {
  const t = useTranslations('partnerMappings')
  const table = useTranslations('table')
  const providers = useProviderLocal()
  const channels = useChannelWorkspace()
  const store = usePartnerDemoState(`partners.mappings.v1:${scope}`, seed, parseMappings)
  const ready = store.ready && providers.ready && channels.ready
  const can = (action: string) => permissions.includes(`provider_channel.${action}`)
  const [archived, setArchived] = useState(false)
  const [edit, setEdit] = useState<Mapping | 'new'>()
  const [action, setAction] = useState<{ row: Mapping; type: 'archive' | 'restore' }>()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const visible = useMemo(
    () => store.value.filter((row) => row.archived === archived),
    [store.value, archived],
  )
  const providerOptions = providers.rows
    .filter((row) => !row.deleted_at)
    .map((row) => ({ value: row.id, label: `${row.name} · ${row.code}` }))
  const channelOptions = channels.rows
    .filter((row) => !row.deleted_at)
    .map((row) => ({ value: row.id, label: `${row.name} · ${row.code}` }))
  function confirm() {
    if (!action || !ready || !can(action.type === 'archive' ? 'delete' : 'update')) return
    const row = store.current.current.find(({ id }) => id === action.row.id)
    if (!row || row.archived !== (action.type === 'restore')) return setError('unavailable')
    if (action.type === 'restore' && conflicts(store.current.current, row))
      return setError('duplicate')
    if (action.type === 'restore' && !linked(row)) return setError('unavailable')
    store.commit(
      store.current.current.map((item) =>
        item.id === row.id
          ? { ...item, archived: !row.archived, updated_at: new Date().toISOString() }
          : item,
      ),
    )
    setNotice(action.type === 'archive' ? 'archivedNotice' : 'restoredNotice')
    setAction(undefined)
  }
  const linked = (row: Mapping) =>
    providerOptions.some(({ value }) => value === row.provider_id) &&
    channelOptions.some(({ value }) => value === row.channel_id)
  function save(data: FormData) {
    if (!edit || !ready || !can(edit === 'new' ? 'create' : 'update')) return 'unavailable'
    const current =
      edit === 'new'
        ? undefined
        : store.current.current.find(({ id, archived }) => id === edit.id && !archived)
    if (edit !== 'new' && (!current || current.archived)) return 'unavailable'
    const parsed = mappingSchema.safeParse({
      id: current?.id ?? crypto.randomUUID(),
      provider_id: current?.provider_id ?? data.get('provider'),
      channel_id: current?.channel_id ?? data.get('channel'),
      code: data.get('code'),
      status: data.get('status'),
      min_amount: data.get('min') || undefined,
      max_amount: data.get('max') || undefined,
      expiry: data.get('expiry') ? Number(data.get('expiry')) : undefined,
      updated_at: new Date().toISOString(),
      archived: false,
    })
    if (!parsed.success) return 'invalid'
    const row = parsed.data
    if (exceedsMaximum(row.min_amount, row.max_amount)) return 'invalidRange'
    if (!linked(row)) return 'unavailable'
    if (conflicts(store.current.current, row)) return 'duplicate'
    store.commit(
      current
        ? store.current.current.map((item) => (item.id === row.id ? row : item))
        : [row, ...store.current.current],
    )
    setArchived(false)
    setEdit(undefined)
    setNotice('saved')
  }
  const providerName = (id: string) =>
    providers.rows.find((row) => row.id === id)?.name ?? t('unknown')
  const channelName = (id: string) =>
    channels.rows.find((row) => row.id === id)?.name ?? t('unknown')
  const columns: ColumnDef<Mapping>[] = [
    {
      id: 'provider',
      accessorFn: (row) => providerName(row.provider_id),
      header: t('provider'),
      size: 185,
      cell: ({ row, getValue }) =>
        permissions.includes('provider.view') ? (
          <Link
            className="text-primary hover:underline"
            href={`/partners/providers/${encodeURIComponent(row.original.provider_id)}`}
          >
            {String(getValue())}
          </Link>
        ) : (
          String(getValue())
        ),
    },
    {
      id: 'channel',
      accessorFn: (row) => channelName(row.channel_id),
      header: t('channel'),
      size: 185,
      cell: ({ row, getValue }) =>
        permissions.includes('channel.view') ? (
          <Link
            className="text-primary hover:underline"
            href={`/partners/channels/${encodeURIComponent(row.original.channel_id)}`}
          >
            {String(getValue())}
          </Link>
        ) : (
          String(getValue())
        ),
    },
    { accessorKey: 'code', header: t('code') },
    {
      accessorKey: 'status',
      header: t('status'),
      cell: ({ row }) => (
        <SemanticStatus
          label={t(
            row.original.archived
              ? 'archived'
              : !linked(row.original)
                ? 'unavailableStatus'
                : row.original.status === 'ACTIVE'
                  ? 'active'
                  : 'inactive',
          )}
          tone={
            !row.original.archived && linked(row.original) && row.original.status === 'ACTIVE'
              ? 'success'
              : 'neutral'
          }
        />
      ),
    },
    { accessorKey: 'updated_at', header: t('updated') },
  ]
  if (can('update') || can('delete'))
    columns.push({
      id: 'actions',
      header: t('actions'),
      size: 210,
      cell: ({ row: { original: row } }) => (
        <div className="flex gap-1">
          {!row.archived && can('update') && (
            <Button variant="outline" size="sm" onClick={() => setEdit(row)}>
              {t('edit')}
            </Button>
          )}
          {!row.archived && can('delete') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setError('')
                setAction({ row, type: 'archive' })
              }}
            >
              {t('archive')}
            </Button>
          )}
          {row.archived && can('update') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setError('')
                setAction({ row, type: 'restore' })
              }}
            >
              {t('restore')}
            </Button>
          )}
        </div>
      ),
    })
  return (
    <div className="min-w-0 space-y-3">
      <WorkspaceListHeader
        title={t('title')}
        description={t('description')}
        create={
          can('create')
            ? {
                label: t('add'),
                disabled: !ready || !providerOptions.length || !channelOptions.length,
                onClick: () => setEdit('new'),
              }
            : undefined
        }
        extraActions={
          <Button
            variant="outline"
            size="toolbar"
            shape="pill"
            aria-pressed={archived}
            onClick={() => setArchived(!archived)}
          >
            {t(archived ? 'showCurrent' : 'showArchived')}
          </Button>
        }
      />
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(notice)}
        </p>
      )}
      {ready && can('create') && (!providerOptions.length || !channelOptions.length) && (
        <p className="text-sm text-muted-foreground">{t('needLinks')}</p>
      )}
      <ClientTableWorkspace
        key={String(archived)}
        label={t('title')}
        data={visible}
        columns={columns}
        getRowId={(row) => row.id}
        isLoading={!ready}
        emptyMessage={t('empty')}
        searchValues={(row) => [
          row.code,
          providerName(row.provider_id),
          channelName(row.channel_id),
        ]}
        sortBy="updated_at"
        sortLabels={[table('newestFirst'), table('oldestFirst')]}
        fields={[{ id: 'code', type: 'text', label: t('code') }]}
      />
      {edit && (
        <MappingEditor
          row={edit === 'new' ? undefined : edit}
          providerOptions={providerOptions}
          channelOptions={channelOptions}
          close={() => setEdit(undefined)}
          save={save}
        />
      )}
      {action && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setAction(undefined)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t(action.type)}</DialogTitle>
              <DialogDescription>
                {t(action.type === 'archive' ? 'archiveHelp' : 'restoreHelp')}
              </DialogDescription>
            </DialogHeader>
            <p className="text-sm wrap-anywhere">
              {providerName(action.row.provider_id)} · {channelName(action.row.channel_id)}
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setAction(undefined)}>
                {t('cancel')}
              </Button>
              <Button
                variant={action.type === 'archive' ? 'destructive' : 'default'}
                onClick={confirm}
              >
                {t('confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function MappingEditor({
  row,
  providerOptions,
  channelOptions,
  close,
  save,
}: {
  row?: Mapping
  providerOptions: Option[]
  channelOptions: Option[]
  close: () => void
  save: (form: FormData) => string | undefined
}) {
  const t = useTranslations('partnerMappings')
  const [error, setError] = useState<string>()
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(row ? 'edit' : 'add')}</DialogTitle>
          <DialogDescription>{t('editorHelp')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            setError(save(new FormData(event.currentTarget)))
          }}
        >
          {!row && (
            <>
              <SelectField
                name="provider"
                label={t('provider')}
                options={providerOptions}
                required
                placeholder={t('select')}
              />
              <SelectField
                name="channel"
                label={t('channel')}
                options={channelOptions}
                required
                placeholder={t('select')}
              />
            </>
          )}
          <SelectField
            name="status"
            label={t('status')}
            defaultValue={row?.status ?? 'INACTIVE'}
            required
            options={[
              { value: 'INACTIVE', label: t('inactive') },
              { value: 'ACTIVE', label: t('active') },
            ]}
          />
          {(['code', 'min', 'max', 'expiry'] as const).map((key) => (
            <InputField
              key={key}
              label={t(key)}
              name={key}
              defaultValue={
                key === 'min' ? row?.min_amount : key === 'max' ? row?.max_amount : row?.[key]
              }
              type={key === 'expiry' ? 'number' : 'text'}
              min={key === 'expiry' ? 1 : undefined}
              step={key === 'expiry' ? 1 : undefined}
              maxLength={key === 'code' ? 120 : 64}
              inputMode={key === 'min' || key === 'max' ? 'decimal' : undefined}
            />
          ))}
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(error)}
            </p>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={close}>
              {t('cancel')}
            </Button>
            <Button type="submit">{t('save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
