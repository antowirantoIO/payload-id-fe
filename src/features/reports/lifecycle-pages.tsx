'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { useLocale, useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useId, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ClientTableWorkspace } from '@/components/shared/data-table/client-table-workspace'
import { WorkspaceListHeader } from '@/components/shared/data-table/workspace-list-header'
import {
  RecordCard,
  RecordFields,
  RecordLayout,
  RecordSummary,
} from '@/components/shared/record-layout'
import { RecordDetailLink, RecordPageHeader } from '@/components/shared/record-page-header'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { downloadFile } from '@/lib/download'
import { Interval, ReportDateRange, readRange, SelectField } from './fields'
import {
  defaultRange,
  exportTypes,
  fixture,
  formats,
  groups,
  intervals,
  type Job,
  jobStatus,
  jobTable,
  jobTiming,
  type Schedule,
  scheduleTypes,
  serialize,
  statuses,
} from './model'
import { useReports } from './provider'
import { ResultTable } from './report-pages'

function Modal({
  title,
  description,
  close,
  children,
}: {
  title: string
  description?: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

function useUtcDate() {
  const locale = useLocale()
  return useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }),
    [locale],
  )
}

export function SchedulesPage() {
  const t = useTranslations('reports')
  const recipientId = useId()
  const table = useTranslations('table')
  const { workspace, ready, schedules, createSchedule, deleteSchedule } = useReports()
  const date = useUtcDate()
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Schedule>()
  const [error, setError] = useState(false)
  const columns: ColumnDef<Schedule>[] = [
    {
      accessorKey: 'report_type',
      header: t('kind'),
      cell: ({ row }) => t(`types.${row.original.report_type}`),
    },
    {
      accessorKey: 'schedule',
      header: t('interval'),
      cell: ({ row }) => t(`intervals.${row.original.schedule}`),
    },
    {
      accessorKey: 'recipients',
      header: t('recipients'),
      cell: ({ row }) => (
        <span className="block max-w-72 whitespace-normal wrap-anywhere">
          {row.original.recipients.join(', ')}
        </span>
      ),
    },
    {
      id: 'filters',
      header: t('filters'),
      cell: ({ row }) =>
        row.original.filters
          ? `${row.original.filters.start_date} – ${row.original.filters.end_date}`
          : '—',
    },
    {
      accessorKey: 'created_at',
      header: t('created'),
      cell: ({ row }) => date.format(new Date(row.original.created_at)),
    },
    ...(workspace.schedule
      ? [
          {
            id: 'remove',
            header: '',
            cell: ({ row }: { row: { original: Schedule } }) => (
              <Button variant="outline" size="sm" onClick={() => setDeleting(row.original)}>
                {t('remove')}
              </Button>
            ),
          },
        ]
      : []),
  ]
  const close = () => {
    setCreating(false)
    setError(false)
  }
  return (
    <div className="min-w-0 space-y-3">
      <WorkspaceListHeader
        title={t('schedules')}
        description={t('scheduleHelp')}
        create={
          workspace.schedule
            ? { disabled: !ready, onClick: () => setCreating(true), label: t('createSchedule') }
            : undefined
        }
      />
      <ClientTableWorkspace
        label={t('schedules')}
        data={schedules}
        columns={columns}
        getRowId={(row) => row.id}
        isLoading={!ready}
        emptyMessage={t(ready ? 'empty' : 'loading')}
        sortBy="created_at"
        sortLabels={[table('newestFirst'), table('oldestFirst')]}
        fields={[
          {
            id: 'schedule',
            type: 'enum',
            label: t('interval'),
            options: intervals.map((value) => ({ value, label: t(`intervals.${value}`) })),
          },
        ]}
        quickFields={['schedule']}
        searchValues={(row) => [t(`types.${row.report_type}`), ...row.recipients]}
      />
      {creating && (
        <Modal title={t('createSchedule')} description={t('scheduleHelp')} close={close}>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const dates = readRange(form)
              const recipients = [
                ...new Set(
                  String(form.get('recipients'))
                    .split(',')
                    .map((email) => email.trim())
                    .filter(Boolean),
                ),
              ]
              if (
                !createSchedule({
                  report_type: form.get('report_type'),
                  schedule: form.get('interval'),
                  recipients,
                  filters: dates.start_date || dates.end_date ? dates : undefined,
                })
              ) {
                setError(true)
                return
              }
              close()
              toast.success(t('saved'))
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                name="report_type"
                label={t('kind')}
                value="revenue"
                options={scheduleTypes.map((type) => ({ value: type, label: t(`types.${type}`) }))}
              />
              <Interval value="weekly" />
              <div className="grid min-w-0 gap-1.5 sm:col-span-2">
                <Label htmlFor={recipientId}>{t('recipients')}</Label>
                <Input
                  id={recipientId}
                  aria-describedby={`${recipientId}-help`}
                  name="recipients"
                  type="email"
                  multiple
                  required
                  maxLength={5100}
                />
                <span id={`${recipientId}-help`} className="text-xs text-muted-foreground">
                  {t('recipientsHelp')}
                </span>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <ReportDateRange />
              </div>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t('scheduleError')}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {t('cancel')}
              </Button>
              <Button type="submit">{t('createSchedule')}</Button>
            </DialogFooter>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal
          title={t('remove')}
          description={t('removeHelp')}
          close={() => setDeleting(undefined)}
        >
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(undefined)}>
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteSchedule(deleting.id)) toast.success(t('removed'))
                setDeleting(undefined)
              }}
            >
              {t('remove')}
            </Button>
          </DialogFooter>
        </Modal>
      )}
    </div>
  )
}

type Status = (typeof statuses)[number]
function JobBadge({ status }: { status: Status }) {
  const t = useTranslations('reports')
  return (
    <SemanticStatus
      tone={
        status === 'COMPLETED'
          ? 'success'
          : status === 'FAILED'
            ? 'danger'
            : status === 'PROCESSING'
              ? 'warning'
              : 'neutral'
      }
      label={t(`statuses.${status}`)}
    />
  )
}

function useJobs() {
  const { jobs, workspace, ready } = useReports()
  const [now, setNow] = useState(0)
  const tables = useMemo(() => {
    const fixtures = new Map<string, ReturnType<typeof fixture>>()
    return jobs.map((job) => {
      const today = new Date(job.created_at).toISOString().slice(0, 10)
      const data = fixtures.get(today) ?? fixture({ ...workspace, today })
      fixtures.set(today, data)
      return { job, table: jobTable(data, job) }
    })
  }, [jobs, workspace])
  const next = tables.reduce((min, { job, table }) => {
    const changes = [
      job.created_at + jobTiming.processing,
      job.created_at + jobTiming.completed,
      ...(table.rows.length ? [job.created_at + jobTiming.completed + jobTiming.lifetime] : []),
    ]
    return Math.min(min, ...changes.filter((at) => at > now))
  }, Number.POSITIVE_INFINITY)
  useEffect(() => {
    if (ready) setNow(Date.now())
  }, [ready])
  useEffect(() => {
    if (!Number.isFinite(next)) return
    const id = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(2_147_483_647, Math.max(0, next - Date.now())),
    )
    return () => window.clearTimeout(id)
  }, [next])
  return tables.map(({ job, table }) => ({
    ...job,
    table,
    status: jobStatus(job, now, !!table.rows.length),
  }))
}

type JobRow = ReturnType<typeof useJobs>[number]
function Download({ job }: { job: JobRow }) {
  const t = useTranslations('reports')
  return (
    <Button
      variant="outline"
      disabled={job.status !== 'COMPLETED'}
      onClick={() => {
        if (jobStatus(job, Date.now(), !!job.table.rows.length) !== 'COMPLETED') return
        downloadFile(
          serialize(job.table, job.format),
          `report-${job.type}-${job.start_date}-to-${job.end_date}.${job.format}`,
          job.format === 'json' ? 'application/json' : undefined,
        )
      }}
    >
      {t('download')}
    </Button>
  )
}

export function ExportsPage() {
  const t = useTranslations('reports')
  const table = useTranslations('table')
  const date = useUtcDate()
  const { workspace, enqueue, ready } = useReports()
  const rows = useJobs()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Job['type']>('revenue')
  const [error, setError] = useState(false)
  const close = () => {
    setOpen(false)
    setError(false)
    setKind('revenue')
  }
  const columns: ColumnDef<JobRow>[] = [
    {
      accessorKey: 'type',
      header: t('kind'),
      cell: ({ row }) => (
        <RecordDetailLink href={`/reports/exports/${row.original.id}`}>
          {`${t(`types.${row.original.type}`)} · ${row.original.id.slice(0, 8)}`}
        </RecordDetailLink>
      ),
    },
    {
      accessorKey: 'format',
      header: t('format'),
      cell: ({ row }) => row.original.format.toUpperCase(),
    },
    {
      accessorKey: 'status',
      header: t('current'),
      cell: ({ row }) => <JobBadge status={row.original.status} />,
    },
    {
      id: 'range',
      header: t('filters'),
      cell: ({ row }) => `${row.original.start_date} – ${row.original.end_date}`,
    },
    {
      accessorKey: 'created_at',
      header: t('created'),
      cell: ({ row }) => date.format(row.original.created_at),
    },
  ]
  return (
    <div className="min-w-0 space-y-3">
      <WorkspaceListHeader
        title={t('exports')}
        description={t('exportHelp')}
        create={{ disabled: !ready, onClick: () => setOpen(true), label: t('createExport') }}
      />
      <ClientTableWorkspace
        label={t('exports')}
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        isLoading={!ready}
        emptyMessage={t(ready ? 'empty' : 'loading')}
        sortBy="created_at"
        sortLabels={[table('newestFirst'), table('oldestFirst')]}
        fields={[
          {
            id: 'status',
            type: 'enum',
            label: t('current'),
            options: statuses.map((value) => ({ value, label: t(`statuses.${value}`) })),
          },
          {
            id: 'type',
            type: 'enum',
            label: t('kind'),
            options: exportTypes.map((value) => ({ value, label: t(`types.${value}`) })),
          },
        ]}
        quickFields={['status', 'type']}
        searchValues={(row) => [row.id, t(`types.${row.type}`), row.format]}
      />
      {open && (
        <Modal title={t('createExport')} description={t('exportHelp')} close={close}>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const id = enqueue({
                ...readRange(form),
                type: form.get('type'),
                format: form.get('format'),
                group_by: form.get('group_by') ?? 'merchant',
                interval: form.get('interval') ?? 'monthly',
                merchant_id: form.get('merchant_id') || undefined,
              })
              if (!id) {
                setError(true)
                return
              }
              close()
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                name="type"
                label={t('kind')}
                value={kind}
                onChange={(value) => setKind(value === 'fee' ? 'fee' : 'revenue')}
                options={exportTypes.map((type) => ({ value: type, label: t(`types.${type}`) }))}
              />
              <SelectField
                name="format"
                label={t('format')}
                options={formats.map((format) => ({ value: format, label: format.toUpperCase() }))}
              />
              <div className="min-w-0 sm:col-span-2">
                <ReportDateRange range={defaultRange(workspace.today)} />
              </div>
              {kind === 'revenue' ? (
                <SelectField
                  name="group_by"
                  label={t('group')}
                  value="merchant"
                  options={groups.map((group) => ({
                    value: group,
                    label: t(`fields.${group}_id`),
                  }))}
                />
              ) : (
                <Interval value="monthly" />
              )}
              <SelectField
                name="merchant_id"
                label={t('fields.merchant_id')}
                options={[
                  { value: '', label: t('all') },
                  ...workspace.merchants.map(({ id, name }) => ({ value: id, label: name })),
                ]}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t('queueError')}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {t('cancel')}
              </Button>
              <Button type="submit">{t('createExport')}</Button>
            </DialogFooter>
          </form>
        </Modal>
      )}
    </div>
  )
}

export function ExportDetail({ id }: { id: string }) {
  const t = useTranslations('reports')
  const table = useTranslations('table')
  const date = useUtcDate()
  const { ready, workspace } = useReports()
  const job = useJobs().find((row) => row.id === id)
  const completed = job && (job.status === 'COMPLETED' || job.status === 'EXPIRED')
  return (
    <div className="min-w-0 space-y-5">
      <RecordPageHeader
        title={t('exportDetail')}
        reference={job?.id}
        list={t('exports')}
        href="/reports/exports"
        back={table('backToList')}
        actions={completed && <Download job={job} />}
      />
      {job ? (
        <RecordLayout
          summary={
            <RecordSummary title={t('current')}>
              <JobBadge status={job.status} />
              <RecordFields
                summary
                fields={[
                  [t('created'), date.format(job.created_at)],
                  ...(completed
                    ? ([
                        [t('completed'), date.format(job.created_at + jobTiming.completed)],
                        [
                          t('expires'),
                          date.format(job.created_at + jobTiming.completed + jobTiming.lifetime),
                        ],
                      ] as [string, string][])
                    : []),
                ]}
              />
              {job.status === 'FAILED' && (
                <p className="text-xs text-destructive">{t('failedHelp')}</p>
              )}
            </RecordSummary>
          }
        >
          <RecordCard
            title={t('exportParameters')}
            fields={[
              [t('kind'), t(`types.${job.type}`)],
              [t('format'), job.format.toUpperCase()],
              [t('filters'), `${job.start_date} – ${job.end_date}`],
              [
                t('fields.merchant_id'),
                workspace.merchants.find((m) => m.id === job.merchant_id)?.name ?? t('all'),
              ],
              job.type === 'revenue'
                ? [t('group'), t(`fields.${job.group_by}_id`)]
                : [t('interval'), t(`intervals.${job.interval}`)],
            ]}
          />
        </RecordLayout>
      ) : (
        <p role="status">{t(ready ? 'missing' : 'loading')}</p>
      )}
      {job?.status === 'COMPLETED' && (
        <ResultTable key={id} title={t('exportPreview')} result={job.table} />
      )}
    </div>
  )
}
