'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { CalendarDays, ChartColumn, FileChartColumn, Files, Info } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { type ReactNode, useMemo, useState } from 'react'
import { WorkspaceHeader } from '@/components/shared/dashboard/workspace-header'
import { ExportCsvButton } from '@/components/shared/data-table/export-csv-button'
import { RecordTable } from '@/components/shared/data-table/record-table'
import { RecordCard } from '@/components/shared/record-layout'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDecimalMoney } from '@/lib/decimal-money'
import { downloadFile } from '@/lib/download'
import { Interval, ReportDateRange, readRange, SelectField } from './fields'
import {
  buildReport,
  defaultRange,
  dimensions,
  financialReport,
  groups,
  merchantAllowed,
  metrics,
  type Range,
  type Report,
  type ReportTable,
  rangeSchema,
  reportSchema,
  reportTypes,
  serialize,
} from './model'
import { useReports } from './provider'

export function Overview() {
  const t = useTranslations('reports')
  const locale = useLocale()
  const { workspace, data, jobs, schedules, ready } = useReports()
  const range = defaultRange(workspace.today)
  const summary = workspace.financial ? financialReport(data, range) : undefined
  const sections = [
    {
      visible: workspace.read,
      title: t('operational'),
      description: t('operationalHelp'),
      icon: FileChartColumn,
    },
    {
      visible: workspace.financial,
      title: t('financial'),
      description: t('financialHelp'),
      icon: ChartColumn,
    },
    {
      visible: workspace.read,
      title: t('schedules'),
      description: t('scheduleHelp'),
      icon: CalendarDays,
      count: ready ? schedules.length : '—',
    },
    {
      visible: workspace.export,
      title: t('exports'),
      description: t('exportHelp'),
      icon: Files,
      count: ready ? jobs.length : '—',
    },
  ]
  return (
    <div className="space-y-5">
      <WorkspaceHeader title={t('title')} description={t('overview')} />
      {summary && (
        <MetricsPanel
          title={t('periodSummary')}
          range={range}
          values={(['tpv', 'gross_revenue', 'net_revenue'] as const).map((key) => [
            t(`fields.${key}`),
            formatDecimalMoney(locale, 'IDR', String(summary[key])),
          ])}
        />
      )}
      <RecordCard title={t('workspaceSections')}>
        <ul className="divide-y divide-border/70">
          {sections
            .filter((section) => section.visible)
            .map(({ title, description, icon: Icon, count }) => (
              <li key={title} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-medium">{title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
                {count !== undefined && (
                  <span className="rounded-md bg-muted px-2.5 py-1 text-sm font-semibold tabular-nums">
                    {count}
                  </span>
                )}
              </li>
            ))}
        </ul>
      </RecordCard>
    </div>
  )
}

function MetricsPanel({
  title,
  range,
  values,
}: {
  title: string
  range: Range
  values: [string, string][]
}) {
  return (
    <RecordCard title={title} description={`${range.start_date} – ${range.end_date} · UTC`}>
      <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
        {values.map(([label, value], index) => (
          <div
            key={label}
            className={index === 0 ? 'rounded-xl bg-primary/10 p-4' : 'rounded-xl bg-muted/55 p-4'}
          >
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold tracking-tight wrap-anywhere tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </RecordCard>
  )
}

const monetary = new Set<string>([
  ...metrics.filter((key) => key !== 'count'),
  'revenue_amount',
  'expense_amount',
  'profit',
])
type DisplayRow = Record<string, string | number> & { id: string }
export function ResultTable({
  title,
  result,
  actions,
  description,
}: {
  title: string
  result: ReportTable
  actions?: ReactNode
  description?: string
}) {
  const t = useTranslations('reports')
  const locale = useLocale()
  const { workspace } = useReports()
  const first = result.columns[0]
  const columns: ColumnDef<DisplayRow>[] = result.columns.map((key) => ({
    accessorKey: key,
    header: t(`fields.${key}`),
    cell: ({ row }) => {
      const value = row.original[key]
      if (key === 'merchant_id')
        return workspace.merchants.find(({ id }) => id === value)?.name ?? value
      if (typeof value !== 'number') return value
      return (
        <span className="tabular-nums">
          {monetary.has(key)
            ? formatDecimalMoney(locale, 'IDR', String(value))
            : value.toLocaleString(locale)}
        </span>
      )
    },
  }))
  const rows = result.rows.map<DisplayRow>((row, i) => ({
    id: String(i),
    ...Object.fromEntries(result.columns.map((key, index) => [key, row[index]])),
  }))
  return (
    <RecordTable
      title={title}
      description={description}
      actions={actions}
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      emptyMessage={t('empty')}
      sortBy={first}
    />
  )
}

export function OperationalPage() {
  const t = useTranslations('reports')
  const { workspace, data } = useReports()
  const initial = defaultRange(workspace.today)
  const [kind, setKind] = useState('revenue')
  const [report, setReport] = useState<Report>({
    ...initial,
    type: 'revenue',
    group_by: 'channel',
    interval: 'monthly',
    dimensions: [],
    metrics: [],
  })
  const [error, setError] = useState(false)
  const result = useMemo(() => buildReport(data, report), [data, report])
  return (
    <div className="min-w-0 space-y-5">
      <WorkspaceHeader title={t('operational')} description={t('operationalHelp')} />
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(17rem,21rem)_minmax(0,1fr)]">
        <RecordCard title={t('reportSetup')}>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const parsed = reportSchema.safeParse({
                ...readRange(form),
                type: form.get('type'),
                group_by: form.get('group_by') ?? 'channel',
                interval: form.get('interval') ?? 'monthly',
                merchant_id: form.get('merchant_id') || undefined,
                dimensions: form.getAll('dimensions'),
                metrics: form.getAll('metrics'),
              })
              setError(!parsed.success || !merchantAllowed(workspace, parsed.data?.merchant_id))
              if (parsed.success && merchantAllowed(workspace, parsed.data.merchant_id))
                setReport(parsed.data)
            }}
          >
            <div className="grid gap-3">
              <SelectField
                name="type"
                label={t('kind')}
                value={kind}
                onChange={setKind}
                options={reportTypes.map((type) => ({ value: type, label: t(`types.${type}`) }))}
              />
              <ReportDateRange range={initial} />
              {kind === 'revenue' ? (
                <SelectField
                  name="group_by"
                  label={t('group')}
                  value="channel"
                  options={groups.map((group) => ({
                    value: group,
                    label: t(`fields.${group}_id`),
                  }))}
                />
              ) : (
                <Interval
                  key={kind}
                  value={kind === 'custom' ? '' : 'monthly'}
                  optional={kind === 'custom'}
                />
              )}
              {(kind === 'revenue' || kind === 'fee') && (
                <SelectField
                  name="merchant_id"
                  label={t('fields.merchant_id')}
                  options={[
                    { value: '', label: t('all') },
                    ...workspace.merchants.map(({ id, name }) => ({ value: id, label: name })),
                  ]}
                />
              )}
            </div>
            {kind === 'custom' && (
              <div className="grid gap-3">
                {(
                  [
                    ['dimensions', dimensions],
                    ['metrics', metrics],
                  ] as const
                ).map(([name, values]) => (
                  <fieldset key={name} className="rounded-lg border bg-muted/35 p-3">
                    <legend className="px-1 text-sm font-medium">{t(name)}</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {values.map((key) => (
                        <div key={key} className="flex items-start gap-2">
                          <Checkbox
                            id={`report-${name}-${key}`}
                            name={name}
                            value={key}
                            className="mt-0.5"
                            defaultChecked={
                              key === 'channel_id' || key === 'count' || key === 'volume'
                            }
                          />
                          <Label
                            htmlFor={`report-${name}-${key}`}
                            className="text-xs leading-relaxed"
                          >
                            {t(`fields.${key}`)}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t('invalid')}
              </p>
            )}
            <Button type="submit" className="w-full">
              {t('generate')}
            </Button>
          </form>
        </RecordCard>
        <div className="min-w-0 space-y-3">
          {report.type === 'refund' && (
            <p className="flex items-start gap-2 rounded-lg border bg-card p-3 text-xs text-muted-foreground">
              <Info className="size-4 shrink-0" aria-hidden="true" />
              {t('refundHelp')}
            </p>
          )}
          <ResultTable
            key={JSON.stringify(report)}
            title={t('results')}
            description={`${t(`types.${report.type}`)} · ${report.start_date} – ${report.end_date} · UTC`}
            result={result}
            actions={
              workspace.export && (report.type === 'revenue' || report.type === 'fee') ? (
                <ExportCsvButton
                  label={t('downloadReport')}
                  disabled={!result.rows.length}
                  onClick={() =>
                    downloadFile(
                      serialize(result, 'csv'),
                      `report-${report.type}-${report.start_date}-to-${report.end_date}.csv`,
                    )
                  }
                />
              ) : undefined
            }
          />
        </div>
      </div>
    </div>
  )
}

export function FinancialPage() {
  const t = useTranslations('reports')
  const locale = useLocale()
  const { workspace, data } = useReports()
  const initial = defaultRange(workspace.today)
  const [range, setRange] = useState<Range>(initial)
  const [error, setError] = useState(false)
  const result = useMemo(() => financialReport(data, range), [data, range])
  const money = (value: number) => formatDecimalMoney(locale, 'IDR', String(value))
  return (
    <div className="min-w-0 space-y-5">
      <WorkspaceHeader title={t('financial')} description={t('financialHelp')} />
      <RecordCard title={t('filters')}>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            const parsed = rangeSchema.safeParse(readRange(new FormData(event.currentTarget)))
            setError(!parsed.success)
            if (parsed.success) setRange(parsed.data)
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[minmax(0,23rem)_auto] sm:items-end sm:justify-start">
            <ReportDateRange range={initial} />
            <Button type="submit" className="h-(--portal-field-height)">
              {t('apply')}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t('invalid')}
            </p>
          )}
        </form>
      </RecordCard>
      {!result.count && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('empty')}
        </p>
      )}
      <MetricsPanel
        title={t('periodSummary')}
        range={range}
        values={(
          ['net_revenue', 'tpv', 'gross_revenue', 'cost_of_revenue', 'cash_position'] as const
        ).map((key) => [
          t(`fields.${key}`),
          money(key === 'cash_position' ? result.outstanding.cash_position : result[key]),
        ])}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <RecordCard
          title={t('outstanding')}
          fields={(Object.keys(result.outstanding) as (keyof typeof result.outstanding)[]).map(
            (key) => [t(`fields.${key}`), money(result.outstanding[key])],
          )}
        />
        <RecordCard
          title={t('coverage')}
          description={t('coverageHelp')}
          fields={[
            [t('current'), result.coverage.status],
            ...(['cash_balance', 'wallet_total', 'shortfall'] as const).map(
              (key): [string, string] => [t(`fields.${key}`), money(result.coverage[key])],
            ),
            [
              t('fields.coverage_ratio'),
              `${result.coverage.coverage_ratio.toLocaleString(locale)}×`,
            ],
          ]}
        />
      </div>
      <Tabs defaultValue="profit" className="min-w-0 gap-3">
        <TabsList
          aria-label={t('breakdown')}
          variant="line"
          className="w-full justify-start overflow-x-auto"
        >
          <TabsTrigger className="flex-none" value="profit">
            {t('profit')}
          </TabsTrigger>
          <TabsTrigger className="flex-none" value="revenue">
            {t('byChannel')}
          </TabsTrigger>
          <TabsTrigger className="flex-none" value="expense">
            {t('byProvider')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="revenue" className="min-w-0">
          <ResultTable
            title={t('byChannel')}
            result={{
              columns: ['channel_id', 'account', 'revenue_amount'],
              rows: result.count
                ? result.byChannel.map((r) => [r.code, r.revenue, r.revenue_amount])
                : [],
            }}
          />
        </TabsContent>
        <TabsContent value="expense" className="min-w-0">
          <ResultTable
            title={t('byProvider')}
            result={{
              columns: ['provider_id', 'channel_id', 'account', 'expense_amount'],
              rows: result.count
                ? result.byChannel.flatMap((r) =>
                    r.expense ? [['Doku', r.code, r.expense, r.expense_amount]] : [],
                  )
                : [],
            }}
          />
        </TabsContent>
        <TabsContent value="profit" className="min-w-0">
          <ResultTable
            title={t('profit')}
            result={{
              columns: ['channel_id', 'revenue_amount', 'expense_amount', 'profit'],
              rows: result.count
                ? result.byChannel.map((r) => [
                    r.code,
                    r.revenue_amount,
                    r.expense_amount,
                    r.profit,
                  ])
                : [],
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
